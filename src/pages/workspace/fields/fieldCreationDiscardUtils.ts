/**
 * Helpers for guarding unsaved report and invoice field creation drafts across the multi-step creation flow.
 */
import getNavigationActionForReplay from '@libs/Navigation/helpers/getNavigationActionForReplay';
import isNavigationStateWithRoutes from '@libs/Navigation/helpers/isNavigationStateWithRoutes';
import {isNamedActionPayload} from '@libs/Navigation/helpers/linkTo/getMinimalAction';
import navigationRef from '@libs/Navigation/navigationRef';
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';
import type {WorkspaceReportFieldForm} from '@src/types/form/WorkspaceReportFieldForm';
import INPUT_IDS from '@src/types/form/WorkspaceReportFieldForm';

import type {NavigationAction, NavigationState, PartialState} from '@react-navigation/native';
import type {OnyxEntry} from 'react-native-onyx';

const REPORT_FIELD_CREATION_SCREENS = new Set<string>([
    SCREENS.WORKSPACE.REPORT_FIELDS_CREATE,
    SCREENS.WORKSPACE.REPORT_FIELDS_TYPE_SELECTOR,
    SCREENS.WORKSPACE.REPORT_FIELDS_LIST_VALUES,
    SCREENS.WORKSPACE.REPORT_FIELDS_ADD_VALUE,
    SCREENS.WORKSPACE.REPORT_FIELDS_VALUE_SETTINGS,
    SCREENS.WORKSPACE.REPORT_FIELDS_EDIT_VALUE,
    SCREENS.WORKSPACE.DYNAMIC_REPORT_FIELDS_INITIAL_LIST_VALUE,
]);

const INVOICE_FIELD_CREATION_SCREENS = new Set<string>([
    SCREENS.WORKSPACE.INVOICE_FIELDS_CREATE,
    SCREENS.WORKSPACE.INVOICE_FIELDS_TYPE_SELECTOR,
    SCREENS.WORKSPACE.INVOICE_FIELDS_LIST_VALUES,
    SCREENS.WORKSPACE.INVOICE_FIELDS_ADD_VALUE,
    SCREENS.WORKSPACE.INVOICE_FIELDS_VALUE_SETTINGS,
    SCREENS.WORKSPACE.INVOICE_FIELDS_EDIT_VALUE,
    SCREENS.WORKSPACE.DYNAMIC_INVOICE_FIELDS_INITIAL_LIST_VALUE,
]);

function getCreationFlowScreens(isInvoiceField: boolean): Set<string> {
    return isInvoiceField ? INVOICE_FIELD_CREATION_SCREENS : REPORT_FIELD_CREATION_SCREENS;
}

function getParamString(params: unknown, key: string): string | undefined {
    if (!isRecord(params)) {
        return undefined;
    }

    const value = params[key];
    if (typeof value === 'string') {
        return value;
    }

    // In a RESET, nested screen params can live under `params.params`.
    return getParamString(params.params, key);
}

function isRouteInFieldCreationFlow(routeName: string, params: unknown, policyID: string, isInvoiceField: boolean): boolean {
    if (!getCreationFlowScreens(isInvoiceField).has(routeName)) {
        return false;
    }

    // List-values screens are shared with existing fields; a route with a reportFieldID is outside creation.
    if (getParamString(params, 'reportFieldID')) {
        return false;
    }

    const routePolicyID = getParamString(params, 'policyID');
    return routePolicyID === undefined || routePolicyID === policyID;
}

function doesStateContainFieldCreationRoute(state: PartialState<NavigationState>, policyID: string, isInvoiceField: boolean): boolean {
    return state.routes.some(
        (route) =>
            isRouteInFieldCreationFlow(route.name, route.params, policyID, isInvoiceField) ||
            (isNavigationStateWithRoutes(route.state) && doesStateContainFieldCreationRoute(route.state, policyID, isInvoiceField)),
    );
}

/**
 * Returns true when the new-field creation draft contains any user-entered name, type, initial value, or list values.
 */
function hasUnsavedFieldCreationDraft(formDraft: OnyxEntry<WorkspaceReportFieldForm>): boolean {
    if (!formDraft) {
        return false;
    }

    return (
        !!formDraft[INPUT_IDS.NAME]?.trim() ||
        !!formDraft[INPUT_IDS.TYPE] ||
        !!formDraft[INPUT_IDS.INITIAL_VALUE]?.trim() ||
        (formDraft[INPUT_IDS.LIST_VALUES]?.length ?? 0) > 0
    );
}

/**
 * Returns true when a REPLACE or RESET action keeps the user inside the same field creation flow for the same workspace.
 */
function isNavigationInsideFieldCreationFlow(action: NavigationAction, policyID: string, isInvoiceField: boolean): boolean {
    if (action.type === CONST.NAVIGATION.ACTION_TYPE.REPLACE) {
        return isNamedActionPayload(action.payload) && isRouteInFieldCreationFlow(action.payload.name, action.payload.params, policyID, isInvoiceField);
    }

    if (action.type === CONST.NAVIGATION.ACTION_TYPE.RESET && isNavigationStateWithRoutes(action.payload)) {
        return doesStateContainFieldCreationRoute(action.payload, policyID, isInvoiceField);
    }

    return false;
}

/**
 * Returns true when a blocked navigation action dismisses the entire field creation flow (for example, clicking outside
 * the RHP, pressing Escape, or navigating away via browser history) rather than stepping back to a parent screen in the flow.
 */
function isActionDismissingFieldCreationFlow(action: NavigationAction | undefined, policyID: string, isInvoiceField: boolean): boolean {
    if (!action) {
        return false;
    }

    if (action.type === CONST.NAVIGATION.ACTION_TYPE.DISMISS_MODAL) {
        return true;
    }

    if (action.type === CONST.NAVIGATION.ACTION_TYPE.RESET || action.type === CONST.NAVIGATION.ACTION_TYPE.REPLACE) {
        return !isNavigationInsideFieldCreationFlow(action, policyID, isInvoiceField);
    }

    const rootKey = navigationRef.isReady() ? navigationRef.getRootState()?.key : undefined;
    if (!rootKey) {
        return false;
    }

    return getNavigationActionForReplay(action).target === rootKey;
}

export {hasUnsavedFieldCreationDraft, isNavigationInsideFieldCreationFlow, isActionDismissingFieldCreationFlow};
