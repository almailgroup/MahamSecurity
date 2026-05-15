import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/complaint_details_response.dart';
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

  Future<void> _showHistoryDialog(BuildContext context) async {
    final cubit = context.read<ComplaintDetailsCubit>();
    final l10n = context.localizations;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) {
        return BlocProvider.value(
          value: cubit,
          child: BlocBuilder<ComplaintDetailsCubit, ComplaintDetailsState>(
            buildWhen: (previous, current) =>
                previous.loading != current.loading || previous.history != current.history,
            builder: (context, state) {
              return Dialog(
                insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 560),
                  child: Padding(
                    padding: PaddingValue.medium,
                    child: state.loading
                        ? const Center(child: LoadingIndicator())
                        : state.history.isEmpty
                        ? EmptyDataView(
                            icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                            title: l10n.noHistoryFound,
                          )
                        : SingleChildScrollView(child: _HistoryTimelineCard(history: state.history)),
                  ),
                ),
              );
            },
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isGuard = userType == UserType.guard;
    final complaintData = context.select<ComplaintDetailsCubit, ComplaintResponseData>(
      (value) => value.state.complaint,
    );
    return Scaffold(
      appBar: CustomAppBar(
        title: AppLocalizations.of(context).complaintDetails,
        action: [
          TextButton.icon(
            onPressed: () => _showHistoryDialog(context),
            icon: const Icon(Icons.history),
            label: Text(context.localizations.leaveHistory),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: PaddingValue.normal,
          children: [
            ComplaintListItemView(
              isGuard: isGuard,
              isDetailView: true,
              data: complaintData,
              showEditButton: isGuard
                  ? true
                  : ({UserType.supervisor}.contains(userType)
                        ? rolePermissionList.contains(RolePermissionEnum.complaintReply.key)
                        : false),
              showDeleteButton: false,
              onUpdateTap: () {
                final editPath = isGuard ? 'add-complaint' : 'update-complaint';
                context
                    .push(
                      '${context.currentPath}/$editPath',
                      extra: isGuard
                          ? ComplaintResponseData(
                              id: complaintData.id,
                              subject: complaintData.subject,
                              description: complaintData.description,
                              documents: complaintData.documents,
                            )
                          : ComplaintResponseData(
                              id: complaintData.id,
                              reply: complaintData.reply,
                              status: complaintData.status,
                              replyDocuments: complaintData.replyDocuments,
                            ),
                    )
                    .then((value) {
                      if (value == true && context.mounted) {
                        context.read<ComplaintDetailsCubit>().fetchComplaintDetails();
                      }
                    });
              },
            ),
          ],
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
    return match?.name ?? '-';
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
                        Expanded(child: Container(width: 1.5, color: context.colorScheme.surfaceContainerHigh)),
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
