package discovery

import (
	"bytes"
	"fmt"
	"os"
	"strings"
	"time"

	"golang.org/x/crypto/ssh"
)

const commandTimeout = 30 * time.Second
const maxCommandOutput = 2 << 20

type commandRunner interface {
	Run(command string) (string, string, error)
	RunStream(command string) ([]byte, string, error)
}

type sshRunner struct {
	client *ssh.Client
}

func newSSHRunner(host, user string, auth SSHAuth) (*sshRunner, error) {
	host = strings.TrimSpace(host)
	user = strings.TrimSpace(user)
	if host == "" {
		return nil, fmt.Errorf("ssh host is required")
	}
	if user == "" {
		return nil, fmt.Errorf("ssh user is required")
	}
	config := &ssh.ClientConfig{
		User:            user,
		Auth:            nil,
		HostKeyCallback: ssh.InsecureIgnoreHostKey(),
		Timeout:         10 * time.Second,
	}
	switch auth.Mode {
	case "", "password":
		if strings.TrimSpace(auth.Password) == "" {
			return nil, fmt.Errorf("ssh password is required")
		}
		config.Auth = []ssh.AuthMethod{ssh.Password(auth.Password)}
	case "privateKey":
		key, err := os.ReadFile(auth.PrivateKeyPath)
		if err != nil {
			return nil, fmt.Errorf("read private key: %w", err)
		}
		var signer ssh.Signer
		if auth.Passphrase != "" {
			signer, err = ssh.ParsePrivateKeyWithPassphrase(key, []byte(auth.Passphrase))
		} else {
			signer, err = ssh.ParsePrivateKey(key)
		}
		if err != nil {
			return nil, fmt.Errorf("parse private key: %w", err)
		}
		config.Auth = []ssh.AuthMethod{ssh.PublicKeys(signer)}
	default:
		return nil, fmt.Errorf("unsupported ssh auth mode %q", auth.Mode)
	}
	client, err := ssh.Dial("tcp", hostWithDefaultPort(host), config)
	if err != nil {
		return nil, fmt.Errorf("ssh connect: %w", err)
	}
	return &sshRunner{client: client}, nil
}

func hostWithDefaultPort(host string) string {
	if strings.Contains(host, ":") {
		return host
	}
	return host + ":22"
}

// dialAddress combines a bare host with an optional port, leaving any host that
// already carries a port untouched. The bare host is still used elsewhere as a
// connector expression variable, so this only shapes the SSH dial target.
func dialAddress(host, port string) string {
	host = strings.TrimSpace(host)
	port = strings.TrimSpace(port)
	if host == "" || port == "" || strings.Contains(host, ":") {
		return host
	}
	return host + ":" + port
}

func (r *sshRunner) Close() error {
	return r.client.Close()
}

func (r *sshRunner) Run(command string) (string, string, error) {
	data, stderr, err := r.RunStream(command)
	return string(data), stderr, err
}

func (r *sshRunner) RunStream(command string) ([]byte, string, error) {
	session, err := r.client.NewSession()
	if err != nil {
		return nil, "", fmt.Errorf("new ssh session: %w", err)
	}
	defer session.Close()

	var stdout, stderr limitedBuffer
	stdout.limit = maxCommandOutput
	stderr.limit = maxCommandOutput
	session.Stdout = &stdout
	session.Stderr = &stderr

	done := make(chan error, 1)
	go func() {
		done <- session.Run("sh -lc " + shellQuote(normalizeCommandLineEndings(command)))
	}()
	select {
	case err := <-done:
		if err != nil {
			return stdout.Bytes(), stderr.String(), fmt.Errorf("run command: %w", err)
		}
		return stdout.Bytes(), stderr.String(), nil
	case <-time.After(commandTimeout):
		_ = session.Signal(ssh.SIGKILL)
		return stdout.Bytes(), stderr.String(), fmt.Errorf("command timed out")
	}
}

func shellQuote(s string) string {
	return "'" + strings.ReplaceAll(s, "'", "'\\''") + "'"
}

// normalizeCommandLineEndings keeps connector commands portable when user-edited
// HCL files use Windows line endings. Remote POSIX shells treat a trailing carriage
// return as part of a token (for example, "do\\r"), which breaks multiline commands.
func normalizeCommandLineEndings(command string) string {
	return strings.NewReplacer("\r\n", "\n", "\r", "\n").Replace(command)
}

type limitedBuffer struct {
	bytes.Buffer
	limit int
}

func (b *limitedBuffer) Write(p []byte) (int, error) {
	if b.limit <= 0 || b.Len()+len(p) <= b.limit {
		return b.Buffer.Write(p)
	}
	remaining := b.limit - b.Len()
	if remaining > 0 {
		_, _ = b.Buffer.Write(p[:remaining])
	}
	return len(p), nil
}
