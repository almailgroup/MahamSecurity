import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/enum.dart';

class ComplaintListArgument {
  const ComplaintListArgument({this.complainType, this.creatorUserType, this.listScope});

  final int? complainType;
  final int? creatorUserType;
  final String? listScope;

  bool get isOwnList => listScope == 'own';
}

String complaintActionPath(String currentPath, String child) {
  final base = currentPath.endsWith('/list')
      ? currentPath.substring(0, currentPath.length - '/list'.length)
      : currentPath;
  return '$base/$child';
}

ComplaintListArgument? complaintListArgumentFromExtra(Object? extra) {
  if (extra is ComplaintListArgument) return extra;
  return null;
}

bool companyComplainIsViewOnly(ComplaintResponseData complaint) {
  final reviewStatus = complaint.reviewStatus ?? ComplainReviewStatus.pendingReview;
  if (reviewStatus == ComplainReviewStatus.pendingReview) return true;
  if (reviewStatus == ComplainReviewStatus.approved) return true;
  final hasAssignment =
      (complaint.assignToRoleId?.isNotEmpty ?? false) ||
      (complaint.assignToSiteManagementId?.isNotEmpty ?? false) ||
      (complaint.assignToSiteSupervisorId?.isNotEmpty ?? false) ||
      (complaint.assignToSiteId?.isNotEmpty ?? false);
  if (reviewStatus == ComplainReviewStatus.escalated && hasAssignment) return true;
  return false;
}

bool canShowComplainReply({
  required ComplaintResponseData complaint,
  required UserType? viewer,
  required List<String> permissions,
}) {
  if (complaint.status == ComplaintStatus.resolved || complaint.status == ComplaintStatus.closed) return false;
  final reviewStatus = complaint.reviewStatus ?? ComplainReviewStatus.pendingReview;
  if (reviewStatus == ComplainReviewStatus.pendingReview) return false;
  final isPostApproval =
      reviewStatus == ComplainReviewStatus.approved || reviewStatus == ComplainReviewStatus.escalated;

  if (viewer == UserType.company) return !companyComplainIsViewOnly(complaint);
  if (viewer == UserType.companyRole) {
    return permissions.contains(RolePermissionEnum.complaintReply.key) && isPostApproval;
  }
  if (viewer == UserType.siteSupervisor) {
    final assignedToViewer = complaint.assignToSiteSupervisorId?.isNotEmpty ?? false;
    return assignedToViewer && isPostApproval;
  }
  return false;
}

String complainAssignedToLabel(ComplaintResponseData complaint) {
  final l10n = AppLocalizations.current;
  final assignedTo = complaint.assignedTo?.trim();
  if (assignedTo != null && assignedTo.isNotEmpty) return assignedTo;

  final reviewStatus = complaint.reviewStatus ?? ComplainReviewStatus.pendingReview;
  if (reviewStatus == ComplainReviewStatus.pendingReview) {
    return complaint.assignToRoleData?.roleName ?? l10n.pending;
  }

  final isPostApproval =
      reviewStatus == ComplainReviewStatus.approved || reviewStatus == ComplainReviewStatus.escalated;
  if (isPostApproval) {
    final roleName = complaint.assignToRoleData?.roleName;
    if (roleName != null && roleName.isNotEmpty) {
      final userNames = (complaint.assignToUsersData ?? [])
          .map((user) => user.name ?? '')
          .where((name) => name.isNotEmpty)
          .join(', ');
      return userNames.isEmpty ? '$roleName (${l10n.role})' : '$roleName (${l10n.role}) - $userNames';
    }
    final supervisorName = complaint.assignToSiteSupervisorData?.name;
    if (supervisorName != null && supervisorName.isNotEmpty) {
      return '${l10n.siteSupervisor}: $supervisorName';
    }
    final siteName = complaint.assignToSiteManagementData?.name ?? complaint.assignToSiteData?.name;
    if (siteName != null && siteName.isNotEmpty) {
      return '${l10n.sitesManagement}: $siteName';
    }
    if (reviewStatus == ComplainReviewStatus.escalated) return l10n.companyManagement;
  }
  return '-';
}
