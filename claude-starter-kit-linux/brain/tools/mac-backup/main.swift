import Foundation

// Runs ../backup.sh so macOS privacy checks this signed app, not bash.
// You grant this app Full Disk Access once; rsync inherits it as a child process.
let script = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
    .appendingPathComponent("backup.sh").path
let p = Process()
p.executableURL = URL(fileURLWithPath: "/bin/zsh")
p.arguments = [script]
do { try p.run() } catch { print("Mac Backup: can't start \(script): \(error)"); exit(1) }
p.waitUntilExit()
exit(p.terminationStatus)
