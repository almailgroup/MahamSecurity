import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/employee_task_details_view.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_bloc.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_event.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_state.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class TasksLogsArgument {
  final bool isShowLeading;

  const TasksLogsArgument({this.isShowLeading = false});
}

class TasksView extends StatelessWidget {
  const TasksView({super.key, required this.args});

  final TasksLogsArgument args;

  @override
  Widget build(BuildContext context) {
    return BlocProvider<TasksBloc>(
      create: (context) => TasksBloc(
        TasksState(args: args),
        taskRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: _TasksView(isShowLeading: args.isShowLeading),
    );
  }
}

class _TasksView extends StatelessWidget {
  const _TasksView({required this.isShowLeading});

  final bool isShowLeading;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.tasks, showLeading: isShowLeading),
      body: const _TasksTabView(),
    );
  }
}

class _TasksTabView extends StatelessWidget {
  const _TasksTabView();

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<TasksBloc, List<ScheduleTaskResponse>>((value) => value.state.data);
    final l10n = context.localizations;

    return list.isEmpty
        ? EmptyStateView<TasksBloc>(
            loadingWidget: ListView.separated(
              separatorBuilder: (context, index) {
                return const Gap(Spacing.large);
              },
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
              itemCount: 20,
              physics: const NeverScrollableScrollPhysics(),
              shrinkWrap: true,
              itemBuilder: (c, _) => const TaskLogsItemShimmer(tabIndex: 0),
            ),
            onRetry: () => context.read<TasksBloc>().add(const FetchPaginationList()),
            placeholder: EmptyDataView(
              icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
              title: l10n.noTasksListFound,
            ),
          )
        : RefreshIndicator(
            displacement: mediaQueryPadding.top + Spacing.small,
            onRefresh: () {
              context.read<TasksBloc>().add(const RefreshPaginationList());
              return Future.value();
            },
            child: LoadMoreListener(
              onScrollToEnd: () => context.read<TasksBloc>().add(const LoadMorePaginationList()),
              child: SafeArea(
                child: CustomScrollView(
                  slivers: [
                    SliverTaskList(
                      itemCount: list.length,
                      itemBuilder: (context, index) => TaskLogsItemView(
                        data: list[index],
                        onTap: () {
                          context.push(
                            '/employee-task-details',
                            extra: EmployeeTaskDetailsArgs(
                              data: list[index],
                              onTaskUpdated: (updatedTask) {
                                context.read<TasksBloc>().add(UpdateTaskInList(updatedTask: updatedTask));
                              },
                              onRefreshList: () {
                                context.read<TasksBloc>().add(const RefreshPaginationList());
                              },
                            ),
                          );
                        },
                      ),
                    ),
                    Builder(
                      builder: (context) {
                        final reachAtEnd = context.select<TasksBloc, bool>((value) => value.state.reachAtEnd);

                        final showLoaderMore = !reachAtEnd && list.isNotEmpty;

                        return SliverVisibility(
                          visible: showLoaderMore,
                          sliver: const SliverMainAxisGroup(
                            slivers: [
                              SliverPadding(
                                padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ],
                ),
              ),
            ),
          );
  }
}
