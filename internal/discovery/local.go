package discovery

import (
	"context"
	"fmt"
	"io"
	"os/exec"
	"strings"
	"time"

	"github.com/google/shlex"
	"github.com/yanbo92/topicconsole/internal/profile"
)

type localRunner struct {
	timeout   time.Duration
	maxOutput int
}

type writerOnly struct {
	io.Writer
}

func newLocalRunner() *localRunner {
	return &localRunner{timeout: commandTimeout, maxOutput: maxCommandOutput}
}

func newConnectorRunner(connector Connector, inputs map[string]string, requested SSHAuth, saved *profile.DiscoverySSHAuth) (commandRunner, func(), *profile.DiscoverySSHAuth, error) {
	switch connector.Runtime {
	case "local":
		return newLocalRunner(), func() {}, nil, nil
	case "ssh":
		sshAuth := mergeSSHAuth(requested, saved)
		runner, err := newSSHRunner(dialAddress(inputs["sshHost"], inputs["sshPort"]), inputs["sshUser"], sshAuth)
		if err != nil {
			return nil, nil, nil, err
		}
		return runner, func() { _ = runner.Close() }, discoverySSHAuth(sshAuth), nil
	default:
		return nil, nil, nil, fmt.Errorf("connector %s runtime %q is not supported", connector.ID, connector.Runtime)
	}
}

func (r *localRunner) Run(command string) (string, string, error) {
	data, stderr, err := r.RunStream(command)
	return string(data), stderr, err
}

func (r *localRunner) RunStream(command string) ([]byte, string, error) {
	args, err := shlex.Split(strings.TrimSpace(normalizeCommandLineEndings(command)))
	if err != nil {
		return nil, "", fmt.Errorf("parse command: %w", err)
	}
	if len(args) == 0 {
		return nil, "", fmt.Errorf("command is empty")
	}

	timeout := r.timeout
	if timeout <= 0 {
		timeout = commandTimeout
	}
	limit := r.maxOutput
	if limit <= 0 {
		limit = maxCommandOutput
	}
	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()

	cmd := exec.CommandContext(ctx, args[0], args[1:]...)
	var stdout, stderr limitedBuffer
	stdout.limit = limit
	stderr.limit = limit
	// Hide bytes.Buffer.ReadFrom so os/exec cannot bypass limitedBuffer.Write.
	cmd.Stdout = writerOnly{Writer: &stdout}
	cmd.Stderr = writerOnly{Writer: &stderr}

	err = cmd.Run()
	if ctx.Err() == context.DeadlineExceeded {
		return stdout.Bytes(), stderr.String(), fmt.Errorf("command timed out")
	}
	if err != nil {
		return stdout.Bytes(), stderr.String(), fmt.Errorf("run command: %w", err)
	}
	return stdout.Bytes(), stderr.String(), nil
}
