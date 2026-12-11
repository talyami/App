import Log from '@libs/Log';

import type {NavigationAction} from '@react-navigation/native';

/**
 * Await `onConfirm`, then replay the blocked navigation — but if `onConfirm` rejects, log and run `onError` WITHOUT
 * navigating, so a failed discard leaves the user in place rather than proceeding silently.
 */
function runDiscardConfirmation(
    onConfirm: ((action?: NavigationAction) => void | Promise<void>) | undefined,
    navigate: () => void,
    onError: () => void,
    blockedAction?: NavigationAction,
): void {
    Promise.resolve()
        .then(() => onConfirm?.(blockedAction))
        .then(navigate)
        .catch((error: unknown) => {
            Log.warn('[useDiscardChangesConfirmation] Failed to run onConfirm callback', {error});
            onError();
        });
}

export default runDiscardConfirmation;
