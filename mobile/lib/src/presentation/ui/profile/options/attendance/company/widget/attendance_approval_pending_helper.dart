import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/services/network/response/attendance_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/utils/enum.dart';

class AttendanceApprovalPendingSummary {
  const AttendanceApprovalPendingSummary({
    required this.sitePendingCount,
    required this.awaitingCompanyCount,
  });

  final int sitePendingCount;
  final int awaitingCompanyCount;

  bool get hasPending => sitePendingCount > 0 || awaitingCompanyCount > 0;
}

class AttendanceApprovalPendingHelper {
  AttendanceApprovalPendingHelper._();

  static bool isSitePending(AttendanceApprovalStatus? status) {
    return status == AttendanceApprovalStatus.pending;
  }

  static bool isAwaitingCompany({
    required AttendanceApprovalStatus? siteStatus,
    required AttendanceApprovalStatus? companyStatus,
  }) {
    return siteStatus == AttendanceApprovalStatus.approved &&
        companyStatus == AttendanceApprovalStatus.pending;
  }

  static bool isRequestFullyApproved(AttendanceApprovalRequest? request) {
    return request?.siteStatus == AttendanceApprovalStatus.approved &&
        request?.companyStatus == AttendanceApprovalStatus.approved;
  }

  static bool isSideResolved({
    AttendanceApprovalRequest? request,
    AttendanceApprovalStatus? topLevelStatus,
  }) {
    if (topLevelStatus == AttendanceApprovalStatus.approved ||
        topLevelStatus == AttendanceApprovalStatus.rejected) {
      return true;
    }
    return isRequestFullyApproved(request);
  }

  static bool hasWorkflowPending({
    required AttendanceApprovalStatus? siteStatus,
    required AttendanceApprovalStatus? companyStatus,
    AttendanceApprovalStatus? topLevelStatus,
    AttendanceApprovalRequest? request,
  }) {
    if (isSideResolved(request: request, topLevelStatus: topLevelStatus)) {
      return false;
    }
    return isSitePending(siteStatus) || isAwaitingCompany(siteStatus: siteStatus, companyStatus: companyStatus);
  }

  static bool isActionable({
    required AttendanceApprovalRequest request,
    required UserType? userType,
  }) {
    if (userType == UserType.company || userType == UserType.companyRole || userType == UserType.admin || userType == UserType.subAdmin) {
      return request.companyStatus == AttendanceApprovalStatus.pending;
    } else if (userType == UserType.siteSupervisor) {
      return request.siteStatus == AttendanceApprovalStatus.pending && request.companyStatus == AttendanceApprovalStatus.pending;
    }
    return false;
  }

  static AttendanceApprovalPendingSummary summarize(AttendanceResponse data) {
    var sitePending = 0;
    var awaitingCompany = 0;

    for (final attendance in data.attendances ?? <Attendance>[]) {
      _countApprovalSide(
        request: attendance.checkInApprovalRequest,
        topLevelStatus: attendance.checkInApprovalStatus,
        onSitePending: () => sitePending++,
        onAwaitingCompany: () => awaitingCompany++,
      );
      _countApprovalSide(
        request: attendance.checkOutApprovalRequest,
        topLevelStatus: attendance.checkOutApprovalStatus,
        onSitePending: () => sitePending++,
        onAwaitingCompany: () => awaitingCompany++,
      );
    }

    return AttendanceApprovalPendingSummary(
      sitePendingCount: sitePending,
      awaitingCompanyCount: awaitingCompany,
    );
  }

  static bool isRecordPending(Attendance attendance) {
    var sitePending = 0;
    var awaitingCompany = 0;

    _countApprovalSide(
      request: attendance.checkInApprovalRequest,
      topLevelStatus: attendance.checkInApprovalStatus,
      onSitePending: () => sitePending++,
      onAwaitingCompany: () => awaitingCompany++,
    );
    _countApprovalSide(
      request: attendance.checkOutApprovalRequest,
      topLevelStatus: attendance.checkOutApprovalStatus,
      onSitePending: () => sitePending++,
      onAwaitingCompany: () => awaitingCompany++,
    );

    return sitePending > 0 || awaitingCompany > 0;
  }

  static void _countApprovalSide({
    required AttendanceApprovalRequest? request,
    required AttendanceApprovalStatus? topLevelStatus,
    required VoidCallback onSitePending,
    required VoidCallback onAwaitingCompany,
  }) {
    if (isSideResolved(request: request, topLevelStatus: topLevelStatus)) {
      return;
    }

    if (request != null) {
      _countRequest(request, onSitePending: onSitePending, onAwaitingCompany: onAwaitingCompany);
      return;
    }

    if (topLevelStatus == AttendanceApprovalStatus.pending) {
      onSitePending();
    }
  }

  static void _countRequest(
    AttendanceApprovalRequest request, {
    required VoidCallback onSitePending,
    required VoidCallback onAwaitingCompany,
  }) {
    final siteStatus = request.siteStatus;
    final companyStatus = request.companyStatus;

    if (isSitePending(siteStatus)) {
      onSitePending();
    } else if (isAwaitingCompany(siteStatus: siteStatus, companyStatus: companyStatus)) {
      onAwaitingCompany();
    }
  }
}

class AttendanceApprovalPendingChips extends StatelessWidget {
  const AttendanceApprovalPendingChips({
    super.key,
    required this.summary,
    this.align = CrossAxisAlignment.end,
  });

  final AttendanceApprovalPendingSummary summary;
  final CrossAxisAlignment align;

  static const _awaitingCompanyColor = Color(0xFF1E3A8A);

  @override
  Widget build(BuildContext context) {
    if (!summary.hasPending) return const SizedBox.shrink();

    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final pendingColor = AttendanceApprovalStatus.pending.color;

    return Column(
      crossAxisAlignment: align,
      children: [
        if (summary.sitePendingCount > 0)
          _PendingStatusChip(
            label: l10n.attendanceSitePendingCount(summary.sitePendingCount),
            backgroundColor: pendingColor.applyOpacity(0.12),
            borderColor: pendingColor.applyOpacity(0.45),
            textColor: pendingColor,
            textStyle: textTheme.labelSmall,
          ),
        if (summary.sitePendingCount > 0 && summary.awaitingCompanyCount > 0) const Gap(Spacing.xSmall),
        if (summary.awaitingCompanyCount > 0)
          _PendingStatusChip(
            label: l10n.attendanceAwaitingCompanyCount(summary.awaitingCompanyCount),
            backgroundColor: _awaitingCompanyColor.applyOpacity(0.08),
            borderColor: _awaitingCompanyColor.applyOpacity(0.25),
            textColor: _awaitingCompanyColor,
            textStyle: textTheme.labelSmall,
          ),
      ],
    );
  }
}

class AttendanceRecordApprovalStatusRow extends StatelessWidget {
  const AttendanceRecordApprovalStatusRow({
    super.key,
    required this.request,
    required this.label,
    this.topLevelStatus,
    this.userType,
    this.onApprove,
    this.onReject,
  });

  final AttendanceApprovalRequest? request;
  final AttendanceApprovalStatus? topLevelStatus;
  final String label;
  final UserType? userType;
  final VoidCallback? onApprove;
  final VoidCallback? onReject;

  @override
  Widget build(BuildContext context) {
    if (request == null) return const SizedBox.shrink();

    final siteStatus = request!.siteStatus;
    final companyStatus = request!.companyStatus;

    if (!AttendanceApprovalPendingHelper.hasWorkflowPending(
      siteStatus: siteStatus,
      companyStatus: companyStatus,
      topLevelStatus: topLevelStatus,
      request: request,
    )) {
      return const SizedBox.shrink();
    }

    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.45);

    return Padding(
      padding: const EdgeInsets.only(top: Spacing.small),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            label,
            style: textTheme.labelSmall?.copyWith(
              color: mutedColor,
              fontWeight: FontWeight.w600,
              fontSize: 10,
              letterSpacing: 0.5,
            ),
          ),
          const Gap(Spacing.xSmall),
          Row(
            children: [
              Expanded(
                child: _ApprovalStatusTile(
                  title: context.localizations.attendanceApprovalSiteApproval,
                  status: siteStatus,
                ),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: _ApprovalStatusTile(
                  title: context.localizations.attendanceApprovalCompanyApproval,
                  status: companyStatus,
                ),
              ),
            ],
          ),
          if (onApprove != null &&
              userType != null &&
              AttendanceApprovalPendingHelper.isActionable(
                request: request!,
                userType: userType,
              )) ...[
            const Gap(Spacing.small),
            AttendanceApprovalInlineActionButtons(
              onReject: onReject,
              onApprove: onApprove,
            ),
          ],
        ],
      ),
    );
  }
}

class _ApprovalStatusTile extends StatelessWidget {
  const _ApprovalStatusTile({
    required this.title,
    required this.status,
  });

  final String title;
  final AttendanceApprovalStatus? status;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.45);
    final statusLabel = status?.getLocalizedValue() ?? '—';
    final statusColor = status?.color ?? colorScheme.onSurface;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small + 2, vertical: Spacing.small),
      decoration: BoxDecoration(
        color: colorScheme.onSurface.applyOpacity(0.04),
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: textTheme.labelSmall?.copyWith(
              color: mutedColor,
              fontWeight: FontWeight.w600,
              fontSize: 10,
              letterSpacing: 0.5,
            ),
          ),
          const Gap(3),
          Text(
            statusLabel,
            style: textTheme.bodySmall?.copyWith(
              color: statusColor,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

class _PendingStatusChip extends StatelessWidget {
  const _PendingStatusChip({
    required this.label,
    required this.backgroundColor,
    required this.borderColor,
    required this.textColor,
    this.textStyle,
  });

  final String label;
  final Color backgroundColor;
  final Color borderColor;
  final Color textColor;
  final TextStyle? textStyle;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: borderColor),
      ),
      child: Text(
        label,
        style: (textStyle ?? context.textTheme.labelSmall)?.copyWith(
          color: textColor,
          fontWeight: FontWeight.w700,
          fontSize: 10,
          letterSpacing: 0.3,
        ),
      ),
    );
  }
}
