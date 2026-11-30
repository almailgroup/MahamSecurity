import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/add_penalty_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/logic/task_details_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/logic/task_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_skip_reason.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/task_details_event.dart';
import 'widgets/task_approve_reject_dialog.dart';

class TaskDetailsView extends StatelessWidget {
  final TaskDetailsArgs? args;

  const TaskDetailsView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<TaskDetailsBloc>(
      create: (context) => TaskDetailsBloc(
        const TaskDetailsState(),
        loadingHandler: LoadingDialogHandler(context: context),
        taskRepository: RepositoryProvider.of(context),
        args: args,
      ),
      child: const _TaskDetailsView(),
    );
  }
}

class _TaskDetailsView extends StatefulWidget {
  const _TaskDetailsView();

  @override
  State<_TaskDetailsView> createState() => _TaskDetailsViewState();
}

class _TaskDetailsViewState extends State<_TaskDetailsView> {
  late final ValueNotifier<bool> _isExportingNotifier;

  @override
  void initState() {
    super.initState();
    _isExportingNotifier = ValueNotifier(false);
  }

  @override
  void dispose() {
    _isExportingNotifier.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<TaskDetailsBloc, List<ScheduleTaskResponse>>((bloc) => bloc.state.data);
    final selectedAttemptIndexMap = context.select<TaskDetailsBloc, Map<int, int>>(
      (bloc) => bloc.state is TaskDetailsState ? (bloc.state as TaskDetailsState).selectedAttemptIndexMap : const {},
    );

    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<TaskDetailsBloc>();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.fromValue(userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(
        title: localizations.taskDetails,
        action: [
          BlocSelector<TaskDetailsBloc, PaginationListState<ScheduleTaskResponse>, bool>(
            selector: (state) => (state as TaskDetailsState).isFilterApplied,
            builder: (context, isFilterApplied) {
              return IconButton(
                onPressed: () async {
                  final currentState = bloc.state as TaskDetailsState;
                  final result = await filterTaskDetailsDialog(
                    context: context,
                    statusFilter: currentState.statusFilter,
                    approvalStatusFilter: currentState.approvalStatusFilter,
                    startDate: currentState.startDateFilter,
                    endDate: currentState.endDateFilter,
                    onClearFilter: isFilterApplied ? () => bloc.add(const ClearTaskDetailsFilters()) : null,
                  );
                  if (result == null) return;
                  bloc.add(
                    OnApplyTaskDetailsFilterEvent(
                      status: result['status'] as int?,
                      approvalStatus: result['approvalStatus'] as int?,
                      startDate: result['startDate'] as String?,
                      endDate: result['endDate'] as String?,
                    ),
                  );
                },
                icon: Badge(
                  isLabelVisible: isFilterApplied,
                  smallSize: 7,
                  backgroundColor: context.colorScheme.error,
                  alignment: const Alignment(1.1, -1.1),
                  child: SvgImageFromAsset.square(
                    SvgIcons.icnFilter,
                    size: 20,
                    color: isFilterApplied ? context.colorScheme.primary : context.colorScheme.onPrimaryContainer,
                  ),
                ),
              );
            },
          ),
          BlocBuilder<TaskDetailsBloc, PaginationListState<ScheduleTaskResponse>>(
            builder: (context, state) {
              if (state.data.isEmpty) return const SizedBox.shrink();
              return ExportPopupMenuButton(
                isExportingNotifier: _isExportingNotifier,
                onSelected: (value) {
                  bloc.add(
                    ExportTaskDetailsEvent(
                      exportType: value,
                      onStart: () {
                        if (mounted) _isExportingNotifier.value = true;
                      },
                      onStop: () {
                        if (mounted) _isExportingNotifier.value = false;
                      },
                      onSuccess: (filePath) => context.showExportSuccess(filePath),
                    ),
                  );
                },
              );
            },
          ),
        ],
      ),
      body: list.isEmpty
          ? SafeArea(
              child: EmptyStateView<TaskDetailsBloc>(
                loadingWidget: ListView.separated(
                  separatorBuilder: (_, _) => const Gap(Spacing.large),
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 14),
                  itemCount: 20,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const TaskDetailsShimmer(),
                ),
                onRetry: () => bloc.add(const FetchPaginationList()),
                placeholder: EmptyDataView(
                  icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                  title: localizations.noTaskDetailsFound,
                ),
              ),
            )
          : RefreshIndicator(
              displacement: mediaQueryPadding.top + Spacing.small,
              onRefresh: () {
                bloc
                  ..add(const ClearAttemptSelectionsEvent())
                  ..add(const RefreshPaginationList());
                return Future.value();
              },
              child: LoadMoreListener(
                onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                child: SafeArea(
                  child: Column(
                    children: [
                      Expanded(
                        child: CustomScrollView(
                          slivers: [
                            const SliverGap(Spacing.normal),
                            SliverTaskList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                final taskData = list[index];
                                final attempts = taskData.attempts ?? [];
                                final latestAttemptIndex = attempts.isNotEmpty ? attempts.length - 1 : 0;

                                final effectiveAttemptIndex = selectedAttemptIndexMap[index] ?? latestAttemptIndex;

                                final isSiteTask =
                                    taskData.task?.isSiteAssignee == true ||
                                    taskData.task?.userType == TaskAssigneeType.site.userType;
                                final canManage =
                                    userType == UserType.company ||
                                    userType == UserType.companyRole ||
                                    userType == UserType.subAdmin ||
                                    userType == UserType.siteSupervisor;

                                final isAdmin =
                                    userType == UserType.company ||
                                    userType == UserType.companyRole ||
                                    userType == UserType.subAdmin;
                                final isTaskCreator = taskData.task?.isCreatedByUser(userData?.id) ?? false;
                                final siteSupervisorViewOnly =
                                    userType == UserType.siteSupervisor && !isSiteTask && !isTaskCreator;
                                // Web completed-task actions stay with the creator only.
                                // Company cannot add a follow-up on a guard task a site supervisor created.
                                final hasActionPermission = isTaskCreator;
                                final canManageActions = canManage && hasActionPermission && !siteSupervisorViewOnly;
                                final canApproveTask = canManage && isTaskCreator && !siteSupervisorViewOnly;

                                final isIncompleteTask = isTaskIncompleteDisplay(
                                  status: taskData.status,
                                  deadlineAt: taskData.deadlineAt,
                                  skipReason: taskData.skipReason,
                                  viewer: userType,
                                );
                                final isGuardTask =
                                    taskData.task?.userType == UserType.guard.value || !isSiteTask;
                                final skippedPending = isSkippedPendingTask(taskData);
                                final canPenalize = canApplyIncompleteTaskPenalty(
                                  data: taskData,
                                  viewer: userType,
                                  isGuardTask: isGuardTask,
                                );
                                // Company roles can act on an incomplete task whether or not they created it.
                                final canActOnIncomplete = isIncompleteTask;
                                final canRescheduleSkipped = skippedPending && canRescheduleSkippedDay(userType);
                                final canCancelSkipped =
                                    skippedPending && canCancelSkippedDay(userType, isCreator: isTaskCreator);
                                final canRescheduleIncomplete =
                                    canActOnIncomplete || (isSiteTask ? isAdmin && isTaskCreator : canApproveTask);
                                final canOfferReschedule =
                                    canApproveTask || canActOnIncomplete || canRescheduleSkipped;
                                final canOfferAddTask =
                                    !hasTaskSkipReason(taskData.skipReason) &&
                                    (canManageActions || canActOnIncomplete);

                                return TaskDetailsItemView(
                                  data: taskData,
                                  attemptsCount: attempts.length,
                                  showDeleteButton:
                                      !siteSupervisorViewOnly && !hasTaskSkipReason(taskData.skipReason),
                                  canRescheduleIncomplete: canRescheduleIncomplete,
                                  selectedAttemptIndex: effectiveAttemptIndex,
                                  onAttemptSelected: (idx) {
                                    // Pure BLoC event — no setState, no mounted guard needed.
                                    bloc.add(SelectAttemptIndexEvent(listIndex: index, attemptIndex: idx));
                                  },
                                  onDeleteTap: () {
                                    onDeleteScheduleTask(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        bloc.add(
                                          DeleteScheduleTaskDetails(taskData.id ?? '', () {
                                            if (!mounted) return;
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.taskDetailDeleteSuccessfully,
                                            );
                                          }),
                                        );
                                      },
                                    );
                                  },
                                  onApproveTap: canApproveTask
                                      ? () async {
                                          final result = await showTaskApproveRejectDialog(
                                            context: context,
                                            isApprove: true,
                                          );
                                          // context.mounted: mandatory after every await to
                                          // avoid using a disposed BuildContext.
                                          if (result == true && context.mounted) {
                                            bloc.add(
                                              ApproveRejectTaskEvent(
                                                taskData.id ?? '',
                                                TaskApprovalStatus.approved.value,
                                              ),
                                            );
                                          }
                                        }
                                      : null,
                                  onRescheduleTap: canOfferReschedule
                                      ? () async {
                                          final result = await showTaskRescheduleDialog(
                                            context: context,
                                            maxDate: taskData.schedule?.toDate ?? taskData.task?.endDate,
                                          );
                                          if (result != null && result.reason.isNotEmpty && context.mounted) {
                                            bloc.add(
                                              RescheduleTaskEvent(taskData.id ?? '', result.reason, result.date),
                                            );
                                          }
                                        }
                                      : null,
                                  onApplyPenalty: canPenalize
                                      ? () async {
                                          final employeeId = taskData.guard?.id ?? taskData.task?.guard?.id;
                                          final employeeName = taskData.guard?.name ?? taskData.task?.guard?.name ?? '';
                                          final result = await showAddPenaltySheet(
                                            context,
                                            args: AddPenaltySheetArgs(
                                              isTaskDetails: true,
                                              prefilledEmployeeId: employeeId,
                                              prefilledEmployeeName: employeeName,
                                            ),
                                          );
                                          if (result is TaskPenaltyResult && context.mounted) {
                                            bloc.add(
                                              ApplyTaskPenaltyEvent(
                                                taskData.id ?? '',
                                                employeeId ?? '',
                                                result.amount,
                                                result.comments,
                                                result.penaltyOptionId,
                                                result.latitude,
                                                result.longitude,
                                              ),
                                            );
                                          }
                                        }
                                      : null,
                                  onCancelDayTap: canCancelSkipped
                                      ? () {
                                          onCancelSkippedTaskDay(
                                            context,
                                            onTap: () {
                                              context.pop();
                                              bloc.add(
                                                CancelSkippedTaskEvent(taskData.id ?? '', () {
                                                  if (!mounted) return;
                                                  showSuccessMessage(
                                                    context: context,
                                                    content: localizations.taskScheduledCanceled,
                                                  );
                                                }),
                                              );
                                            },
                                          );
                                        }
                                      : null,
                                  onAddExtraTask: canOfferAddTask
                                      ? () {
                                          final uri = GoRouterState.of(context).uri;
                                          final path = uri.path.replaceAll('/task-details', '/add-task');
                                          final isSite = taskData.task?.isSiteAssignee == true;
                                          context.push(
                                            path,
                                            extra: taskData.task?.copyWith(
                                              moduleType: FormActionType.add.value,
                                              site: isSite && taskData.guard != null
                                                  ? SiteData(id: taskData.guard!.id ?? '', name: taskData.guard!.name)
                                                  : null,
                                              guard: !isSite && taskData.guard != null
                                                  ? GuardResponseData(
                                                      id: taskData.guard!.id,
                                                      name: taskData.guard!.name,
                                                    )
                                                  : null,
                                            ),
                                          );
                                        }
                                      : null,
                                );
                              },
                            ),
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
    );
  }
}
