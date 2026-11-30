import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/enum.dart';

/// own = tickets created by the signed-in site user.
/// assigned = tickets assigned to that site user.
class SupportTicketListArgument {
  const SupportTicketListArgument({this.filterUserType, this.listScope, this.adminTickets = false});

  final int? filterUserType;
  final String? listScope;
  final bool adminTickets;

  bool get isOwnList => listScope == 'own';

  bool get isAssignedList => listScope == 'assigned';
}

SupportTicketListArgument? supportTicketListArgumentFromExtra(Object? extra) {
  if (extra is SupportTicketListArgument) return extra;
  if (extra is int) return SupportTicketListArgument(filterUserType: extra);
  return null;
}

bool canShowSupportTicketChat({required int? reviewStatus, required int? ticketUserType, required UserType? viewer}) {
  // The creator can open their own thread while it is still waiting for approval.
  if (viewer == UserType.guard || viewer == UserType.siteSupervisor) return true;
  if (viewer == UserType.siteManagement && ticketUserType == UserType.siteManagement.value) {
    return true;
  }
  final isCompanyCreatedTicket =
      ticketUserType == UserType.company.value || ticketUserType == UserType.companyRole.value;
  if ((viewer == UserType.company || viewer == UserType.companyRole) && isCompanyCreatedTicket) {
    return true;
  }
  if (reviewStatus == null) return true;
  return reviewStatus != SupportTicketReviewStatus.pendingReview.value;
}

/// Matches the web chat: the ticket creator stays on the left.
/// Company and admin viewers see every other reply on the right.
bool isSupportTicketMessageOnViewerSide({
  required int? messageUserType,
  required int? viewerUserType,
  required int? ticketCreatorUserType,
}) {
  bool isAdminFamily(int? type) => type == UserType.admin.value || type == UserType.subAdmin.value;
  bool isCompanyFamily(int? type) => type == UserType.company.value || type == UserType.companyRole.value;
  final creatorIsLowerLevel =
      ticketCreatorUserType == UserType.guard.value ||
      ticketCreatorUserType == UserType.siteManagement.value ||
      ticketCreatorUserType == UserType.siteSupervisor.value;
  final viewerIsObserver = (isCompanyFamily(viewerUserType) || isAdminFamily(viewerUserType)) && creatorIsLowerLevel;

  if (viewerIsObserver) return messageUserType != ticketCreatorUserType;
  return messageUserType == viewerUserType ||
      (isAdminFamily(messageUserType) && isAdminFamily(viewerUserType)) ||
      (isCompanyFamily(messageUserType) && isCompanyFamily(viewerUserType));
}

bool companySupportTicketIsViewOnly(TicketListModel ticket) {
  final reviewStatus = ticket.reviewStatus;
  if (reviewStatus == SupportTicketReviewStatus.approved.value) return true;
  if (reviewStatus != SupportTicketReviewStatus.escalated.value) return false;
  return _hasAssignee(ticket);
}

bool canCloseSupportTicket({
  required TicketListModel ticket,
  required UserType? viewer,
  required String? viewerId,
  required bool canSupervisorClose,
}) {
  if (ticket.status == SupportTicketType.closed.value) return false;
  return switch (viewer) {
    UserType.company => !companySupportTicketIsViewOnly(ticket),
    UserType.companyRole => canSupervisorClose,
    UserType.siteManagement => ticket.assignToSiteManagementId != null && ticket.assignToSiteManagementId == viewerId,
    UserType.siteSupervisor => ticket.assignToSiteSupervisorId != null && ticket.assignToSiteSupervisorId == viewerId,
    _ => false,
  };
}

bool viewerIsAssignedSupportTicket({
  required TicketListModel ticket,
  required UserType? viewer,
  required String? viewerId,
  String? viewerRoleId,
}) {
  if (viewerId == null || viewerId.isEmpty) return false;
  final assignedUserIds = ticket.assignToUserIds ?? const <String>[];
  if (assignedUserIds.contains(viewerId)) return true;

  switch (viewer) {
    case UserType.siteManagement:
      return ticket.assignToSiteManagementId != null && ticket.assignToSiteManagementId == viewerId;
    case UserType.siteSupervisor:
      return ticket.assignToSiteSupervisorId != null && ticket.assignToSiteSupervisorId == viewerId;
    case UserType.companyRole:
    case UserType.subAdmin:
      if (assignedUserIds.isNotEmpty) return false;
      final expectedAssignType = viewer == UserType.companyRole ? UserType.companyRole.value : UserType.subAdmin.value;
      if (ticket.assignType != null && ticket.assignType != expectedAssignType) return false;
      final roleId = viewerRoleId;
      if (roleId == null || roleId.isEmpty || ticket.assignToRoleId == null) return false;
      return ticket.assignToRoleId == roleId;
    default:
      return false;
  }
}

bool canSendSupportTicketMessage({
  required TicketListModel ticket,
  required UserType? viewer,
  required String? viewerId,
  required bool canSupervisorSend,
  String? viewerRoleId,
}) {
  if (ticket.status == SupportTicketType.closed.value) return false;
  if (viewerIsAssignedSupportTicket(
    ticket: ticket,
    viewer: viewer,
    viewerId: viewerId,
    viewerRoleId: viewerRoleId,
  )) {
    return true;
  }
  if (viewer == UserType.company && companySupportTicketIsViewOnly(ticket)) return false;
  if (viewer == UserType.siteManagement &&
      ticket.userType == UserType.guard.value &&
      ticket.assignToSiteManagementId != viewerId) {
    return false;
  }
  if (viewer == UserType.companyRole) {
    final restrictedCreator =
        ticket.userType == UserType.guard.value || ticket.userType == UserType.siteManagement.value;
    if (restrictedCreator && !canSupervisorSend) return false;
  }
  return canShowSupportTicketChat(reviewStatus: ticket.reviewStatus, ticketUserType: ticket.userType, viewer: viewer);
}

String ticketAssignedToLabel(TicketListModel ticket, AppLocalizations l10n) {
  final reviewStatus = ticket.reviewStatus;
  if (reviewStatus == null || reviewStatus == SupportTicketReviewStatus.pendingReview.value) {
    final roleName = ticket.assignToRoleData?.roleName;
    if (roleName != null && roleName.trim().isNotEmpty) return roleName.trim();
    return l10n.pendingApproval;
  }
  if (reviewStatus != SupportTicketReviewStatus.approved.value &&
      reviewStatus != SupportTicketReviewStatus.escalated.value) {
    return '-';
  }

  final assignedTo = ticket.assignedTo?.trim();
  if (assignedTo != null && assignedTo.isNotEmpty) return assignedTo;

  final roleName = ticket.assignToRoleData?.roleName?.trim();
  if (roleName != null && roleName.isNotEmpty) return roleName;

  final supervisorName = ticket.assignToSiteSupervisorData?.name?.trim();
  if (supervisorName != null && supervisorName.isNotEmpty) {
    return '${l10n.siteSupervisor}: $supervisorName';
  }

  final siteName = ticket.assignToSiteManagementData?.name?.trim();
  if (siteName != null && siteName.isNotEmpty) {
    return '${l10n.sitesManagement}: $siteName';
  }

  return '-';
}

bool _hasAssignee(TicketListModel ticket) {
  return (ticket.assignToRoleId?.isNotEmpty ?? false) ||
      (ticket.assignToSiteManagementId?.isNotEmpty ?? false) ||
      (ticket.assignToSiteSupervisorId?.isNotEmpty ?? false);
}
