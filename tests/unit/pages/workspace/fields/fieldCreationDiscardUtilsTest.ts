import navigationRef from '@libs/Navigation/navigationRef';

import {
    hasUnsavedFieldCreationDraft,
    isActionDismissingFieldCreationFlow,
    isNavigationInsideFieldCreationFlow,
} from '@pages/workspace/fields/fieldCreationDiscardUtils';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';
import type {WorkspaceReportFieldForm} from '@src/types/form/WorkspaceReportFieldForm';

jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {
        isReady: () => true,
        getRootState: () => ({
            key: 'root-stack',
            routes: [{key: 'tab-route'}, {key: 'rhp-route'}],
        }),
    },
}));

describe('fieldCreationDiscardUtils', () => {
    describe('hasUnsavedFieldCreationDraft', () => {
        it('returns false for an empty or initial draft', () => {
            // Given a freshly initialized creation draft with empty values
            const initialDraft: WorkspaceReportFieldForm = {
                name: '',
                type: '',
                initialValue: '',
                listValues: [],
                disabledListValues: [],
                valueName: '',
                newValueName: '',
            };

            // When checking whether the draft has unsaved changes
            // Then undefined, empty, and whitespace-only drafts report no unsaved changes
            expect(hasUnsavedFieldCreationDraft(undefined)).toBe(false);
            expect(hasUnsavedFieldCreationDraft(initialDraft)).toBe(false);
            expect(hasUnsavedFieldCreationDraft({...initialDraft, name: '   ', initialValue: '  '})).toBe(false);
        });

        it('returns true when name, type, initialValue, or listValues are populated', () => {
            // Given a freshly initialized creation draft
            const baseDraft: WorkspaceReportFieldForm = {
                name: '',
                type: '',
                initialValue: '',
                listValues: [],
                disabledListValues: [],
                valueName: '',
                newValueName: '',
            };

            // When any field creation attribute has user-entered data
            // Then each non-empty attribute marks the draft as having unsaved changes
            expect(hasUnsavedFieldCreationDraft({...baseDraft, name: 'Department'})).toBe(true);
            expect(hasUnsavedFieldCreationDraft({...baseDraft, type: CONST.REPORT_FIELD_TYPES.LIST})).toBe(true);
            expect(hasUnsavedFieldCreationDraft({...baseDraft, initialValue: 'Engineering'})).toBe(true);
            expect(hasUnsavedFieldCreationDraft({...baseDraft, listValues: ['Engineering']})).toBe(true);
        });
    });

    describe('isNavigationInsideFieldCreationFlow', () => {
        it('returns true for REPLACE and RESET staying within the same report field creation flow', () => {
            // Given a REPLACE action targeting another screen in the report field creation flow for the same policy
            const replaceAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {
                    name: SCREENS.WORKSPACE.REPORT_FIELDS_LIST_VALUES,
                    params: {policyID: 'policy_1'},
                },
            };

            // Given a RESET action whose nested state still contains a report field creation route for the same policy
            const resetAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.RESET,
                payload: {
                    routes: [
                        {
                            name: 'RightModalNavigator',
                            state: {
                                routes: [{name: SCREENS.WORKSPACE.REPORT_FIELDS_CREATE, params: {policyID: 'policy_1'}}],
                            },
                        },
                    ],
                },
            };

            // When checking whether each action stays inside the report field creation flow
            // Then both return true
            expect(isNavigationInsideFieldCreationFlow(replaceAction, 'policy_1', false)).toBe(true);
            expect(isNavigationInsideFieldCreationFlow(resetAction, 'policy_1', false)).toBe(true);
        });

        it('returns true for invoice field creation screens when isInvoiceField is true', () => {
            // Given a REPLACE action targeting the invoice field list values screen during creation
            const replaceAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {
                    name: SCREENS.WORKSPACE.INVOICE_FIELDS_LIST_VALUES,
                    params: {policyID: 'policy_1'},
                },
            };

            // When checking for invoice field creation vs report field creation
            // Then it stays inside the invoice flow but not the report field flow
            expect(isNavigationInsideFieldCreationFlow(replaceAction, 'policy_1', true)).toBe(true);
            expect(isNavigationInsideFieldCreationFlow(replaceAction, 'policy_1', false)).toBe(false);
        });

        it('returns false when navigating to an existing field, a different workspace, or outside the flow', () => {
            // Given a REPLACE targeting an existing field (with reportFieldID), another policy, or a workspace settings page
            const existingFieldAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {
                    name: SCREENS.WORKSPACE.REPORT_FIELDS_LIST_VALUES,
                    params: {policyID: 'policy_1', reportFieldID: 'field_123'},
                },
            };
            const otherPolicyAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {
                    name: SCREENS.WORKSPACE.REPORT_FIELDS_CREATE,
                    params: {policyID: 'policy_2'},
                },
            };
            const outsideFlowAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.REPLACE,
                payload: {
                    name: SCREENS.WORKSPACE.REPORT_FIELDS_SETTINGS,
                    params: {policyID: 'policy_1'},
                },
            };

            // When checking whether any of these stay inside the creation flow
            // Then all return false so the discard prompt can guard them
            expect(isNavigationInsideFieldCreationFlow(existingFieldAction, 'policy_1', false)).toBe(false);
            expect(isNavigationInsideFieldCreationFlow(otherPolicyAction, 'policy_1', false)).toBe(false);
            expect(isNavigationInsideFieldCreationFlow(outsideFlowAction, 'policy_1', false)).toBe(false);
        });
    });

    describe('isActionDismissingFieldCreationFlow', () => {
        it('returns false for child Back actions that stay inside the RHP stack', () => {
            // Given a child-screen Back or POP action targeting the inner RHP stack rather than the root navigator
            const childGoBack = {type: CONST.NAVIGATION.ACTION_TYPE.GO_BACK, source: 'child-screen-key'};
            const childPop = {type: CONST.NAVIGATION.ACTION_TYPE.POP, source: 'child-screen-key', target: 'rhp-stack'};

            // When checking whether these actions dismiss the whole creation flow
            // Then both return false so only child local input is discarded
            expect(isActionDismissingFieldCreationFlow(childGoBack, 'policy_1', false)).toBe(false);
            expect(isActionDismissingFieldCreationFlow(childPop, 'policy_1', false)).toBe(false);
            expect(isActionDismissingFieldCreationFlow(undefined, 'policy_1', false)).toBe(false);
        });

        it('returns true for outside-RHP clicks, Escape dismissal, and browser RESET leaving the flow', () => {
            // Given an outside-RHP click (GO_BACK from root RHP route), DISMISS_MODAL (Escape), and a RESET leaving the flow
            const outsideClickAction = {type: CONST.NAVIGATION.ACTION_TYPE.GO_BACK, source: 'rhp-route'};
            const escapeDismissAction = {type: CONST.NAVIGATION.ACTION_TYPE.DISMISS_MODAL};
            const browserLeaveAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.RESET,
                payload: {
                    routes: [{name: SCREENS.WORKSPACE.REPORT_FIELDS_SETTINGS, params: {policyID: 'policy_1'}}],
                },
            };

            // When checking whether each action dismisses the whole creation flow
            // Then all return true so the complete creation draft is cleared on Discard
            expect(navigationRef.isReady()).toBe(true);
            expect(isActionDismissingFieldCreationFlow(outsideClickAction, 'policy_1', false)).toBe(true);
            expect(isActionDismissingFieldCreationFlow(escapeDismissAction, 'policy_1', false)).toBe(true);
            expect(isActionDismissingFieldCreationFlow(browserLeaveAction, 'policy_1', false)).toBe(true);
        });

        it('returns false for a browser RESET that remains inside the field creation flow', () => {
            // Given a browser history RESET that still contains the field creation screen for the same policy
            const internalResetAction = {
                type: CONST.NAVIGATION.ACTION_TYPE.RESET,
                payload: {
                    routes: [{name: SCREENS.WORKSPACE.INVOICE_FIELDS_CREATE, params: {policyID: 'policy_1'}}],
                },
            };

            // When checking whether this RESET dismisses the creation flow
            // Then it returns false so internal browser back preserves the draft
            expect(isActionDismissingFieldCreationFlow(internalResetAction, 'policy_1', true)).toBe(false);
        });
    });
});
