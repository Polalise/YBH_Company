// #407: self membership observation only. This executable has no Job mutation API.
using System;
using System.Runtime.InteropServices;

internal static class SoakSelfInspection {
    [DllImport("kernel32.dll", ExactSpelling = true)]
    private static extern IntPtr GetCurrentProcess();
    [DllImport("kernel32.dll", ExactSpelling = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool IsProcessInJob(IntPtr process, IntPtr job, [MarshalAs(UnmanagedType.Bool)] out bool result);

    private static void QueryResult(string membership, bool succeeded) {
        Console.WriteLine("{\"schema\":1,\"mode\":\"self-query\",\"target\":\"current-process-pseudo-handle\",\"job\":\"null-any-job\",\"queryAttempted\":true,\"querySucceeded\":" + (succeeded ? "true" : "false") + ",\"membership\":\"" + membership + "\",\"jobMutation\":false,\"osAdmission\":false,\"longAcceptance\":false}");
    }

    private static int Main(string[] args) {
        if (args.Length == 0 || (args.Length == 1 && args[0] == "--plan")) {
            Console.WriteLine("{\"schema\":1,\"mode\":\"plan\",\"queryAttempted\":false,\"jobMutation\":false,\"osAdmission\":false,\"longAcceptance\":false}");
            return 0;
        }
        if (args.Length != 1 || args[0] != "--self-query") {
            Console.Error.WriteLine("{\"error\":\"unsupported-arguments\",\"queryAttempted\":false}");
            return 2;
        }
        try {
            // Pseudo handle belongs to this fresh process. Never close or export it.
            IntPtr current = GetCurrentProcess();
            if (current != new IntPtr(-1)) { QueryResult("unknown", false); return 0; }
            bool member;
            bool success = IsProcessInJob(current, IntPtr.Zero, out member);
            QueryResult(success ? (member ? "present" : "absent") : "unknown", success);
        } catch {
            QueryResult("unknown", false);
        }
        return 0;
    }
}
