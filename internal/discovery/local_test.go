package discovery

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestLocalRunnerExecutesQuotedArgumentsWithoutShellExpansion(t *testing.T) {
	t.Setenv("GO_WANT_LOCAL_RUNNER_HELPER", "1")
	runner := newLocalRunner()
	command := localHelperCommand("stdout", "two words", "$HOME", "a;b")
	stdout, stderr, err := runner.Run(command)
	if err != nil {
		t.Fatalf("Run() error = %v, stderr = %q", err, stderr)
	}
	if stdout != "two words|$HOME|a;b" {
		t.Fatalf("stdout = %q", stdout)
	}
	if stderr != "" {
		t.Fatalf("stderr = %q", stderr)
	}
}

func TestLocalRunnerReturnsBoundedStderrOnFailure(t *testing.T) {
	t.Setenv("GO_WANT_LOCAL_RUNNER_HELPER", "1")
	runner := &localRunner{timeout: 5 * time.Second, maxOutput: 8}
	stdout, stderr, err := runner.Run(localHelperCommand("fail", "abcdefghijk"))
	if err == nil || !strings.Contains(err.Error(), "run command") {
		t.Fatalf("Run() error = %v", err)
	}
	if stdout != "" {
		t.Fatalf("stdout = %q", stdout)
	}
	if stderr != "abcdefgh" {
		t.Fatalf("stderr = %q, want bounded output", stderr)
	}
}

func TestLocalRunnerTimesOut(t *testing.T) {
	t.Setenv("GO_WANT_LOCAL_RUNNER_HELPER", "1")
	runner := &localRunner{timeout: 20 * time.Millisecond, maxOutput: 1024}
	_, _, err := runner.Run(localHelperCommand("sleep", "200"))
	if err == nil || !strings.Contains(err.Error(), "command timed out") {
		t.Fatalf("Run() error = %v", err)
	}
}

func TestLocalRunnerBoundsStdout(t *testing.T) {
	t.Setenv("GO_WANT_LOCAL_RUNNER_HELPER", "1")
	runner := &localRunner{timeout: 5 * time.Second, maxOutput: 16}
	stdout, _, err := runner.Run(localHelperCommand("repeat", "64"))
	if err != nil {
		t.Fatalf("Run() error = %v", err)
	}
	if len(stdout) != 16 {
		t.Fatalf("stdout length = %d, want 16", len(stdout))
	}
}

func TestLocalRunnerRejectsEmptyAndMalformedCommands(t *testing.T) {
	runner := newLocalRunner()
	for _, command := range []string{"", "   ", "'unterminated"} {
		if _, _, err := runner.Run(command); err == nil {
			t.Fatalf("Run(%q) succeeded", command)
		}
	}
}

func TestNewConnectorRunnerUsesLocalRuntimeWithoutSSHMetadata(t *testing.T) {
	connector := Connector{ID: "local", Runtime: "local"}
	runner, closeRunner, sshAuth, err := newConnectorRunner(connector, nil, SSHAuth{Mode: "unsupported"}, nil)
	if err != nil {
		t.Fatalf("newConnectorRunner() error = %v", err)
	}
	defer closeRunner()
	if _, ok := runner.(*localRunner); !ok {
		t.Fatalf("runner = %T, want *localRunner", runner)
	}
	if sshAuth != nil {
		t.Fatalf("sshAuth = %#v, want nil", sshAuth)
	}
}

func TestLocalRunnerHelperProcess(t *testing.T) {
	if os.Getenv("GO_WANT_LOCAL_RUNNER_HELPER") != "1" {
		return
	}
	separator := -1
	for i, arg := range os.Args {
		if arg == "--" {
			separator = i
			break
		}
	}
	if separator == -1 || separator+1 >= len(os.Args) {
		os.Exit(2)
	}
	args := os.Args[separator+1:]
	switch args[0] {
	case "stdout":
		fmt.Print(strings.Join(args[1:], "|"))
	case "fail":
		fmt.Fprint(os.Stderr, args[1])
		os.Exit(3)
	case "sleep":
		milliseconds, _ := strconv.Atoi(args[1])
		time.Sleep(time.Duration(milliseconds) * time.Millisecond)
	case "repeat":
		count, _ := strconv.Atoi(args[1])
		fmt.Print(strings.Repeat("x", count))
	default:
		os.Exit(2)
	}
	os.Exit(0)
}

func localHelperCommand(args ...string) string {
	parts := []string{shellQuote(os.Args[0]), "-test.run=TestLocalRunnerHelperProcess", "--"}
	for _, arg := range args {
		parts = append(parts, shellQuote(arg))
	}
	return strings.Join(parts, " ")
}
