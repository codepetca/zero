'use strict';

// The notification and the Start Page cancel the same browser attempt.
function withSignInProgress(vscode, title, controller, run, track) {
  return vscode.window.withProgress({location:vscode.ProgressLocation.Notification, title, cancellable:true}, async (progress, token) => {
    const cancel = () => controller.abort();
    const subscription = token?.onCancellationRequested(cancel);
    const update = track?.(cancel);
    try {
      if (token?.isCancellationRequested) cancel();
      update?.('Opening browser sign-in…');
      return await run(message => {
        progress.report?.({message});
        update?.(message);
      });
    } finally {
      subscription?.dispose();
      update?.();
    }
  });
}

module.exports = {withSignInProgress};
