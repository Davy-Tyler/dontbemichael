/**
 * The app's own console (stdout and stderr) can close under it: on Linux the
 * launcher or terminal that started the app may exit, and the next
 * console.log fails with EPIPE. Node reports that as an `error` event on the
 * stream, and with no listener it becomes an uncaught exception (issue 838:
 * 42 in the first minute, each one a failure report, and the uncaught handler's
 * own console.error fails the same way).
 *
 * Nobody reads a closed console, so a failed write is dropped: these streams
 * get a listener that keeps their errors from becoming uncaught exceptions.
 */
export interface ErrorStream {
  on(event: 'error', listener: (err: Error) => void): unknown;
}

export function quietConsoleStreams(streams: ReadonlyArray<ErrorStream | null | undefined>): void {
  for (const s of streams) {
    // Dropped: a console that cannot be written has no one to tell.
    s?.on('error', () => undefined);
  }
}
