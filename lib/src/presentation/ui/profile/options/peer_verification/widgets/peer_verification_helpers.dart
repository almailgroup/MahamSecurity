import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

class PeerVerificationStatusValue {
  static const pending = 0;
  static const verified = 1;
  static const failed = 2;
  static const closed = 3;

  static const failureDeadline = 1;
  static const failureOutside = 2;
  static const failureCheckedOut = 3;
}

bool peerVerificationCanList(UserType? userType, List<String> permissions) {
  if (userType == UserType.company || userType == UserType.siteSupervisor) return true;
  if (userType == UserType.companyRole) {
    return permissions.contains(RolePermissionEnum.peerVerificationList.key);
  }
  return false;
}

bool peerVerificationCanAssign(UserType? userType, List<String> permissions) {
  if (userType == UserType.company || userType == UserType.siteSupervisor) return true;
  if (userType == UserType.companyRole) {
    return permissions.contains(RolePermissionEnum.peerVerificationAdd.key);
  }
  return false;
}

bool peerVerificationCanReassign(UserType? userType, List<String> permissions) {
  if (userType == UserType.company || userType == UserType.siteSupervisor) return true;
  if (userType == UserType.companyRole) {
    return permissions.contains(RolePermissionEnum.peerVerificationUpdate.key);
  }
  return false;
}

bool peerVerificationCanClose(UserType? userType, List<String> permissions) {
  if (userType == UserType.company || userType == UserType.siteSupervisor) return true;
  if (userType == UserType.companyRole) {
    return permissions.contains(RolePermissionEnum.peerVerificationClose.key);
  }
  return false;
}

bool peerVerificationCanViewPhoto(UserType? userType, List<String> permissions) {
  if (userType == UserType.company || userType == UserType.siteSupervisor) return true;
  if (userType == UserType.companyRole) {
    return permissions.contains(RolePermissionEnum.peerVerificationView.key);
  }
  return false;
}

bool sameSideCanClosePeerVerification(int? actorType, int? creatorType) {
  if (actorType == null || creatorType == null) return false;
  final companySide = {UserType.company.value, UserType.companyRole.value};
  if (companySide.contains(creatorType)) return companySide.contains(actorType);
  if (creatorType == UserType.siteSupervisor.value) return actorType == UserType.siteSupervisor.value;
  if (creatorType == UserType.siteManagement.value) return actorType == UserType.siteManagement.value;
  return false;
}

bool peerVerificationCanCloseRow({
  required UserType? userType,
  required List<String> permissions,
  required PeerVerificationModel item,
}) {
  if (!peerVerificationCanClose(userType, permissions)) return false;
  if (item.status != PeerVerificationStatusValue.pending && item.status != PeerVerificationStatusValue.failed) {
    return false;
  }
  return sameSideCanClosePeerVerification(userType?.value, item.assignedBy?.userType);
}

String peerVerificationStatusLabel(AppLocalizations l10n, int status) {
  return switch (status) {
    PeerVerificationStatusValue.verified => l10n.peerVerificationVerified,
    PeerVerificationStatusValue.failed => l10n.peerVerificationFailed,
    PeerVerificationStatusValue.closed => l10n.closed,
    _ => l10n.pending,
  };
}

String peerVerificationReasonLabel(AppLocalizations l10n, int? reason) {
  return switch (reason) {
    PeerVerificationStatusValue.failureDeadline => l10n.peerVerificationReasonDeadline,
    PeerVerificationStatusValue.failureOutside => l10n.peerVerificationReasonOutside,
    PeerVerificationStatusValue.failureCheckedOut => l10n.peerVerificationReasonCheckedOut,
    _ => '',
  };
}

Color peerVerificationStatusColor(BuildContext context, int status) {
  final statusColor = StatusColor.of(context);
  return switch (status) {
    PeerVerificationStatusValue.verified => statusColor.success,
    PeerVerificationStatusValue.failed => context.colorScheme.error,
    PeerVerificationStatusValue.closed => context.colorScheme.onSurface.applyOpacity(0.55),
    _ => statusColor.pending,
  };
}

String formatPeerDate(DateTime? date, String? timezone) {
  if (date == null) return '—';
  if (timezone != null && timezone.isNotEmpty) {
    return date.convertUtcToZone(timezone, 'dd MMM yyyy, HH:mm');
  }
  return DateFormat('dd MMM yyyy, HH:mm').format(date.toLocal());
}

String peerVerificationImageUrl(String? path) {
  final trimmed = path?.trim() ?? '';
  if (trimmed.isEmpty) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
    return trimmed;
  }
  final base = AppEnvironment.fromDartEnvironment().imageBaseUrl;
  if (base.isEmpty) return trimmed;
  final normalizedBase = base.endsWith('/') ? base.substring(0, base.length - 1) : base;
  final normalizedPath = trimmed.startsWith('/') ? trimmed.substring(1) : trimmed;
  return '$normalizedBase/$normalizedPath';
}

class PeerVerificationStatusChip extends StatelessWidget {
  const PeerVerificationStatusChip({super.key, required this.status, this.reason});

  final int status;
  final String? reason;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final color = peerVerificationStatusColor(context, status);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
          decoration: BoxDecoration(
            color: color.applyOpacity(0.12),
            borderRadius: ShapeBorderRadius.small,
          ),
          child: Text(
            peerVerificationStatusLabel(l10n, status),
            style: context.textTheme.labelMedium?.copyWith(color: color, fontWeight: FontWeight.w600),
          ),
        ),
        if (reason != null && reason!.isNotEmpty) ...[
          const SizedBox(height: Spacing.xSmall),
          Text(
            reason!,
            style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.6)),
          ),
        ],
      ],
    );
  }
}
