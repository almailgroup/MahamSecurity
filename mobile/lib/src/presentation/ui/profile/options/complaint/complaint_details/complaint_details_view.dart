import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_details/complaint_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_details/complaint_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class ComplaintDetailsView extends StatelessWidget {
  const ComplaintDetailsView({super.key, required this.args});

  final ComplaintResponseData args;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ComplaintDetailsCubit(taskRepository: RepositoryProvider.of(context), args: args),
      child: _ComplaintDetailsBody(args: args),
    );
  }
}

class _ComplaintDetailsBody extends StatelessWidget {
  const _ComplaintDetailsBody({required this.args});

  final ComplaintResponseData args;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isGuard = userType == UserType.guard;

    return PermissionGuard(
      permissionKey: RolePermissionEnum.complaintViewDetails.key,
      title: AppLocalizations.of(context).complaintDetails,
      child: Scaffold(
        appBar: CustomAppBar(
          title: AppLocalizations.of(context).complaintDetails,
        ),
        body: SafeArea(
          child: BlocBuilder<ComplaintDetailsCubit, ComplaintDetailsState>(
          builder: (context, state) {
            if (state.loading && state.history.isEmpty) {
              return const _ComplaintDetailsShimmer();
            }

            final complaintData = state.complaint;
            final isPendingReview = complaintData.reviewStatus == ComplainReviewStatus.pendingReview;

            return ListView(
              padding: PaddingValue.normal,
              children: [
                ComplaintListItemView(
                  isGuard: isGuard,
                  isDetailView: true,
                  data: complaintData,
                  showEditButton: isGuard && isPendingReview,
                  showDeleteButton: false,
                  onUpdateTap: () {
                    context.push('${context.currentPath}/add-complaint', extra: complaintData).then((value) {
                      if (value == true && context.mounted) {
                        context.read<ComplaintDetailsCubit>().fetchComplaintDetails();
                      }
                    });
                  },
                  onApprovePressed: () {
                    showApproveComplaintDialog(
                      context: context,
                      complaint: complaintData,
                      isReassignFlow:
                          userType == UserType.companyRole ||
                          (userType == UserType.company && complaintData.reviewStatus == ComplainReviewStatus.escalated),
                    ).then((value) {
                      if (value == true && context.mounted) {
                        context.read<ComplaintDetailsCubit>().fetchComplaintDetails();
                      }
                    });
                  },
                  onReplyPressed: () {
                    context.push('${context.currentPath}/update-complaint', extra: complaintData).then((value) {
                      if (value == true && context.mounted) {
                        context.read<ComplaintDetailsCubit>().fetchComplaintDetails();
                      }
                    });
                  },
                ),
                const Gap(Spacing.medium),
                if (state.loading && state.history.isEmpty)
                  const Center(
                    child: Padding(
                      padding: EdgeInsets.all(Spacing.large),
                      child: LoadingIndicator(),
                    ),
                  )
                else if (state.history.isEmpty)
                  CommonCard(
                    padding: PaddingValue.medium,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          context.localizations.complaintHistory,
                          style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                        ),
                        const CommonDivider(paddingSize: Spacing.medium),
                        Center(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: Spacing.large),
                            child: Text(
                              context.localizations.noHistoryFound,
                              style: context.textTheme.bodyMedium?.copyWith(
                                color: context.colorScheme.onSurface.withValues(alpha: 0.6),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  )
                else
                  CommonCard(
                    child: _HistoryTimelineCard(history: state.history),
                  ),
                if (complaintData.status == ComplaintStatus.closed) ...[
                  const Gap(Spacing.large),
                  Center(
                    child: Text(
                      context.localizations.complaintClosedMessage,
                      style: context.textTheme.bodyMedium?.copyWith(
                        color: context.colorScheme.onSurface.withValues(alpha: 0.6),
                      ),
                    ),
                  ),
                ],
              ],
            );
          },
        ),
      ),
    ),
  );
}
}

class _HistoryTimelineCard extends StatelessWidget {
  const _HistoryTimelineCard({required this.history});

  final List<History> history;

  String _getLocalizedActionLabel(String? action) {
    if (action.isNullOrEmpty) return '-';
    final normalized = action!.trim().toUpperCase();
    final status = ComplaintHistoryStatus.values.firstWhereOrNull((e) => e.label == normalized);
    return status?.getLocalizedValue() ?? action;
  }

  Color? _getActionColor(String? action) {
    if (action.isNullOrEmpty) return AppColors.blue;
    final normalized = action!.trim().toUpperCase();
    final status = ComplaintHistoryStatus.values.firstWhereOrNull((e) => e.label == normalized);
    return status?.color;
  }

  String _getStatusLabel(int? status) {
    if (status == null) return '-';
    final match = ComplaintStatus.values.firstWhereOrNull((e) => e.value == status);
    return match?.getLocalizedValue() ?? '-';
  }

  String _getHistorySentence(History item, BuildContext context) {
    final l10n = context.localizations;

    final action = item.action?.trim().toUpperCase();
    if (action.isNullOrEmpty) return '-';

    final actionAssignName = item.actionAssign?.name;
    final fromStatus = _getStatusLabel(item.fromStatus);
    final toStatus = _getStatusLabel(item.toStatus);

    switch (action) {
      case 'COMPLAINT_CREATED':
        if (!actionAssignName.isNullOrEmpty) {
          return l10n.complaintWasSubmittedAndAssignedToActionAssignNameForReview(actionAssignName ?? '');
        }
        return l10n.complaintWasSubmittedAndIsWaitingForReview;
      case 'COMPLAINT_UPDATED':
        return l10n.complaintDetailsWereUpdated;
      case 'COMPLAINT_DELETED':
        return l10n.complaintWasDeleted;
      case 'STATUS_CHANGED':
        return l10n.statusChangedFromFromStatusToToStatus(fromStatus, toStatus);
      case 'REASSIGNED':
        return l10n.complaintWasReassignedToActionAssignName(actionAssignName ?? '-');
      case 'REPLY_ADDED':
        return l10n.aNewReplyWasAdded;
      case 'REPLY_AND_STATUS_CHANGED':
        return l10n.aReplyWasAddedAndStatusChangedFromFromStatusToToStatus(fromStatus, toStatus);
      case 'AUTO_ESCALATED_TO_COMPANY':
        return l10n.complaintWasAutomaticallyEscalatedToTheCompany;
      case 'APPROVED':
        return l10n.complaintWasApprovedAndAssignedToActionAssignName(actionAssignName ?? '-');
      case 'ASSIGNED':
        return l10n.complaintWasAssignedToActionAssignName(actionAssignName ?? '-');
      case 'ESCALATED':
        return l10n.complaintWasAutomaticallyEscalatedToTheCeo;
      case 'CLOSED':
        return l10n.complaintWasClosed;
      default:
        return '-';
    }
  }

  @override
  Widget build(BuildContext context) {
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final l10n = context.localizations;
    return Padding(
      padding: PaddingValue.medium,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l10n.complaintHistory, style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600)),
          const CommonDivider(paddingSize: Spacing.medium),
          ...List.generate(history.length, (index) {
            final item = history[index];
            final userName = item.actionBy?.name ?? '-';
            final date = item.createdAt?.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a') ?? '-';
            final bool isLast = index == history.length - 1;
            final actionColor = _getActionColor(item.action) ?? AppColors.blue;
            return IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Column(
                    children: [
                      Container(
                        margin: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
                        height: 15,
                        width: 15,
                        decoration: BoxDecoration(
                          color: actionColor.withValues(alpha: 0.3),
                          shape: BoxShape.circle,
                          border: Border.all(color: actionColor, width: 2),
                        ),
                      ),
                      if (!isLast)
                        Expanded(child: Container(width: 1.5, color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3))),
                    ],
                  ),
                  const Gap(Spacing.small),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Spacing.medium),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _getLocalizedActionLabel(item.action),
                            style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                          ),
                          Text(_getHistorySentence(item, context), style: context.textTheme.bodyMedium),
                          const Gap(Spacing.xSmall),
                          Text(
                            '$userName  | $date',
                            style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }
}

class _ComplaintDetailsShimmer extends StatelessWidget {
  const _ComplaintDetailsShimmer();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: PaddingValue.normal,
      physics: const NeverScrollableScrollPhysics(),
      children: [
        // Main Complaint Card Shimmer
        CommonCard(
          padding: PaddingValue.medium,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  BoxShimmer(width: 150, height: 20, radius: 4),
                  BoxShimmer(width: 80, height: 24, radius: 6),
                ],
              ),
              const Gap(Spacing.medium),
              // Field rows
              for (int i = 0; i < 4; i++) ...[
                const Row(
                  children: [
                    BoxShimmer(width: 100, height: 14, radius: 4),
                    Gap(Spacing.small),
                    Expanded(child: BoxShimmer(width: double.infinity, height: 14, radius: 4)),
                  ],
                ),
                const Gap(Spacing.small),
              ],
              const Gap(Spacing.medium),
              // Description / Paragraph shimmer
              const BoxShimmer(width: double.infinity, height: 60, radius: 8),
            ],
          ),
        ),
        const Gap(Spacing.medium),
        // History Timeline Card Shimmer
        CommonCard(
          padding: PaddingValue.medium,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const BoxShimmer(width: 130, height: 18, radius: 4),
              const CommonDivider(paddingSize: Spacing.medium),
              for (int i = 0; i < 3; i++) ...[
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Column(
                        children: [
                          Container(
                            margin: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
                            height: 15,
                            width: 15,
                            decoration: BoxDecoration(
                              color: context.colorScheme.onPrimaryContainer.applyOpacity(0.1),
                              shape: BoxShape.circle,
                              border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3), width: 2),
                            ),
                          ),
                          if (i < 2)
                            Expanded(
                              child: Container(
                                width: 1.5,
                                color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3),
                              ),
                            ),
                        ],
                      ),
                      const Gap(Spacing.small),
                      const Expanded(
                        child: Padding(
                          padding: EdgeInsets.only(bottom: Spacing.medium),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              BoxShimmer(width: 120, height: 14, radius: 4),
                              Gap(Spacing.xSmall),
                              BoxShimmer(width: double.infinity, height: 14, radius: 4),
                              Gap(Spacing.xSmall),
                              BoxShimmer(width: 180, height: 10, radius: 4),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
