// Brain.app: a small native window around Brain's local page, so Brain has its own Dock icon and no browser chrome.
// Starts Brain's server (bin/brain-server) if it isn't already answering, then shows http://localhost:4810.
import Cocoa
import WebKit

let URLString = "http://localhost:4810"
let Home = FileManager.default.homeDirectoryForCurrentUser.path

final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate {
  var window: NSWindow!
  var web: WKWebView!

  func applicationDidFinishLaunching(_ n: Notification) {
    let cfg = WKWebViewConfiguration()
    cfg.preferences.setValue(true, forKey: "fullScreenEnabled")
    web = WKWebView(frame: .zero, configuration: cfg)
    web.navigationDelegate = self; web.uiDelegate = self
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1400, height: 900),
                      styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
    window.title = "Brain"; window.titlebarAppearsTransparent = true; window.titleVisibility = .hidden
    window.backgroundColor = NSColor(red: 0.05, green: 0.04, blue: 0.03, alpha: 1)
    window.contentView = web; window.setFrameAutosaveName("BrainWindow")
    if !window.setFrameUsingName("BrainWindow") { window.center() }
    window.makeKeyAndOrderFront(nil)
    buildMenu()
    startServerThenLoad(tries: 0)
  }

  func ping(_ done: @escaping (Bool) -> Void) {
    var r = URLRequest(url: URL(string: URLString + "/api/ping")!); r.timeoutInterval = 0.5
    URLSession.shared.dataTask(with: r) { _, resp, _ in done((resp as? HTTPURLResponse)?.statusCode == 200) }.resume()
  }
  func startServerThenLoad(tries: Int) {
    ping { ok in
      DispatchQueue.main.async {
        if ok { self.web.load(URLRequest(url: URL(string: URLString)!)); return }
        if tries == 0 { // start the server in the background; it keeps running after Brain closes
          let p = Process(); p.executableURL = URL(fileURLWithPath: "__BRAIN_ROOT__/bin/brain-server"); try? p.run()
        }
        if tries > 180 { self.web.loadHTMLString("<body style='background:#0d0a08;color:#efe6d2;font:15px -apple-system;padding:40px'><h2>Brain's server didn't start.</h2><p>Check ~/Library/Logs/brain.log, or run __BRAIN_ROOT__/bin/brain-server in Terminal.</p></body>", baseURL: nil); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { self.startServerThenLoad(tries: tries + 1) }
      }
    }
  }
  // Links that leave Brain (Canvas, study pages, claude.ai) open in the default browser.
  func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    if let u = a.request.url, a.navigationType == .linkActivated, u.host != "localhost", u.host != "127.0.0.1" { NSWorkspace.shared.open(u); decisionHandler(.cancel); return }
    decisionHandler(.allow)
  }
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
    if let u = a.request.url { if u.host == "localhost" || u.host == "127.0.0.1" { w.load(a.request) } else { NSWorkspace.shared.open(u) } }
    return nil
  }
  func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
    let a = NSAlert(); a.messageText = m; a.runModal(); completionHandler()
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }

  func buildMenu() {
    let main = NSMenu(), appItem = NSMenuItem(); main.addItem(appItem)
    let appMenu = NSMenu(); appItem.submenu = appMenu
    appMenu.addItem(withTitle: "Reload", action: #selector(reload), keyEquivalent: "r").target = self
    appMenu.addItem(NSMenuItem.separator())
    appMenu.addItem(withTitle: "Quit Brain", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    let editItem = NSMenuItem(); main.addItem(editItem)
    let edit = NSMenu(title: "Edit"); editItem.submenu = edit
    for (t, s, k) in [("Undo", "undo:", "z"), ("Redo", "redo:", "Z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")] {
      edit.addItem(withTitle: t, action: Selector(s), keyEquivalent: k)
    }
    let viewItem = NSMenuItem(); main.addItem(viewItem)
    let view = NSMenu(title: "View"); viewItem.submenu = view
    view.addItem(withTitle: "Enter Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f").keyEquivalentModifierMask = [.command, .control]
    NSApp.mainMenu = main
  }
  @objc func reload() { web.reload() }
}

let app = NSApplication.shared
let delegate = App()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.activate(ignoringOtherApps: true)
app.run()
