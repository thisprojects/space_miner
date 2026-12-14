// Prints the window number of the first normal window owned by process <pid>, so that
// screencapture can take Fuse's window alone.
import CoreGraphics
import Foundation

let pid = Int32(CommandLine.arguments[1])!
let windows = CGWindowListCopyWindowInfo([.optionAll], kCGNullWindowID) as! [[String: Any]]
for window in windows {
  if (window[kCGWindowOwnerPID as String] as? Int32) == pid,
     (window[kCGWindowLayer as String] as? Int) == 0,
     let bounds = window[kCGWindowBounds as String] as? [String: Any],
     (bounds["Height"] as? Double ?? 0) > 200 {
    print(window[kCGWindowNumber as String] as! Int)
    break
  }
}
