import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/core/base/exceptions.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

String assetPickerErrorMessage(Object error, AppLocalizations l10n) {
  return switch (error) {
    NetworkConnectionException() => l10n.internetErrorDescription,
    InternalServerException() => l10n.serverErrorDescription,
    RequestTimeoutException() => l10n.timeoutErrorMessage,
    InvalidResponseException(:final message) when message != null && message.isNotEmpty => message,
    RequestProcessingException(:final message) => message,
    _ => l10n.unknownErrorDescription,
  };
}

/// Company roles need `asset_view`. The details API rejects `asset_list` alone,
/// and guards are not allowed to load an asset by id.
bool canOpenAssetDetails({required UserType? userType, required List<String> rolePermissions}) {
  if (userType == UserType.guard) return false;
  if (userType == UserType.companyRole) {
    return rolePermissions.contains(RolePermissionEnum.assetView.key);
  }
  return true;
}

class AssetStatusHelper {
  AssetStatusHelper._();

  static String label(int? value) {
    return AssetAssignmentStatus.fromValue(value)?.getLocalizedValue() ?? '—';
  }

  static Color color(int? value, BuildContext context) {
    switch (AssetAssignmentStatus.fromValue(value)) {
      case AssetAssignmentStatus.available:
        return StatusColor.of(context).success;
      case AssetAssignmentStatus.withSite:
        return const Color(0xFFF5AF19);
      case AssetAssignmentStatus.withEmployee:
        return context.colorScheme.primary;
      case null:
        return context.colorScheme.onSurface;
    }
  }

  static String conditionLabel(int? value) {
    return AssetCondition.fromValue(value)?.getLocalizedValue() ?? '—';
  }

  static String assignmentLevelLabel(int? value) {
    if (value == AssetAssignmentLevel.companyToSite.value) {
      return AppLocalizations.current.assetLevelCompanyToSite;
    }
    if (value == AssetAssignmentLevel.siteToGuard.value) {
      return AppLocalizations.current.assetLevelSiteToEmployee;
    }
    return '—';
  }

  static String actionLabel(String? action) {
    switch ((action ?? '').toUpperCase()) {
      case 'CREATED':
        return AppLocalizations.current.assetActionCreated;
      case 'UPDATED':
        return AppLocalizations.current.assetActionUpdated;
      case 'DEACTIVATED':
        return AppLocalizations.current.assetActionDeactivated;
      case 'ACTIVATED':
        return AppLocalizations.current.assetActionActivated;
      case 'DELETED':
        return AppLocalizations.current.assetActionDeleted;
      case 'ASSIGN':
        return AppLocalizations.current.assetActionAssign;
      case 'HANDOVER':
        return AppLocalizations.current.assetActionHandover;
      case 'RETURN':
        return AppLocalizations.current.assetActionReturn;
      case 'CANCEL':
        return AppLocalizations.current.assetActionCancel;
      case 'REASSIGN':
        return AppLocalizations.current.assetActionReassign;
      default:
        return (action ?? '').trim().isEmpty ? '—' : action!;
    }
  }

  static Color actionColor(String? action, BuildContext context) {
    switch ((action ?? '').toUpperCase()) {
      case 'CREATED':
      case 'ACTIVATED':
        return StatusColor.of(context).success;
      case 'ASSIGN':
      case 'HANDOVER':
      case 'REASSIGN':
        return context.colorScheme.primary;
      case 'RETURN':
      case 'UPDATED':
        return StatusColor.of(context).pending;
      case 'DEACTIVATED':
      case 'DELETED':
      case 'CANCEL':
        return context.colorScheme.error;
      default:
        return context.colorScheme.onSurface;
    }
  }

  static IconData actionIcon(String? action) {
    switch ((action ?? '').toUpperCase()) {
      case 'CREATED':
        return Icons.add_box_rounded;
      case 'UPDATED':
        return Icons.edit_rounded;
      case 'DEACTIVATED':
        return Icons.pause_circle_rounded;
      case 'ACTIVATED':
        return Icons.play_circle_rounded;
      case 'DELETED':
        return Icons.delete_rounded;
      case 'ASSIGN':
        return Icons.person_add_alt_1_rounded;
      case 'HANDOVER':
        return Icons.handshake_rounded;
      case 'RETURN':
        return Icons.undo_rounded;
      case 'CANCEL':
        return Icons.cancel_rounded;
      case 'REASSIGN':
        return Icons.swap_horiz_rounded;
      default:
        return Icons.history_rounded;
    }
  }
}
