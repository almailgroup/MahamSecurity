import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/logs/logic/logs_bloc.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/logs/logic/logs_state.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_bloc.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_event.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_state.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'notes_documents/widgets/widgets.dart';

class TasksLogsArgument {
  final bool isShowLeading;

  const TasksLogsArgument({this.isShowLeading = false});
}

class TasksView extends StatelessWidget {
  const TasksView({super.key, required this.args});

  final TasksLogsArgument args;

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider<TasksBloc>(
          create:
              (context) => TasksBloc(
                TasksState(args: args),
                taskRepository: RepositoryProvider.of(context),
                loadingHandler: LoadingDialogHandler(context: context),
              ),
        ),
        BlocProvider<LogsBloc>(
          create:
              (context) => LogsBloc(
                const LogsState(),
                taskRepository: RepositoryProvider.of(context),
                loadingHandler: LoadingDialogHandler(context: context),
              ),
        ),
      ],
      child: _TasksView(isShowLeading: args.isShowLeading),
    );
  }
}

class _TasksView extends StatefulWidget {
  const _TasksView({required this.isShowLeading});

  final bool isShowLeading;

  @override
  State<_TasksView> createState() => _TasksViewState();
}

class _TasksViewState extends State<_TasksView> with TickerProviderStateMixin {
  late final TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.tasks, showLeading: widget.isShowLeading),
      body: Column(
        children: [
          FillTabBar(
            tabs: [Tab(text: localizations.tasksTitle), Tab(text: localizations.logs)],
            controller: _tabController,
            onTap: (value) {
              _tabController.animateTo(value);
              if (value == TasksReportTabType.tasks.value) {
                context.read<TasksBloc>().add(const RefreshPaginationList());
              }
              if (value == TasksReportTabType.logs.value) {
                context.read<LogsBloc>().add(const RefreshPaginationList());
              }
            },
          ),
          Expanded(
            child: TabBarView(
              controller: _tabController,
              physics: const NeverScrollableScrollPhysics(),
              children: [const _TasksTabView(), const _LogsTabView()],
            ),
          ),
        ],
      ),
    );
  }
}

class _TasksTabView extends StatelessWidget {
  const _TasksTabView();

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;

    final list = context.select<TasksBloc, List<ScheduleTaskResponse>>((value) => value.state.data);

    final state = context.read<TasksBloc>().state;

    return (list.isEmpty || state.loading)
        ? EmptyStateView<TasksBloc>(
          loadingWidget: ListView.separated(
            separatorBuilder: (context, index) {
              return const Gap(Spacing.large);
            },
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 14),
            itemCount: 20,
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            itemBuilder: (_, __) => const TaskLogsItemShimmer(tabIndex: 0),
          ),
          onRetry: () => context.read<TasksBloc>().add(const FetchPaginationList()),
          placeholder: EmptyDataView(
            icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
            title: AppLocalizations.of(context).noTasksListFound,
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
                  const SliverGap(Spacing.normal),
                  SliverTaskList(
                    itemCount: list.length,
                    itemBuilder:
                        (context, index) => TaskLogsItemView(
                          data: list[index],
                          onAttachNotesDocuments: () {
                            context.push('${context.currentPath}/notes-documents', extra: AttachDocumentArgs(
                                taskId: list[index].id, notes: list[index].note, scheduledTaskDocuments: list[index].scheduledTaskDocuments)).then((value) {
                              if (value == true) {
                                context.read<TasksBloc>().add(const RefreshPaginationList());
                              }
                            },);
                          },
                          onChanged: (value) {
                            if (value == list[index].status?.name || value == TasksStatus.pending.name) {
                              return;
                            }
                            final matchType = TasksStatus.values.firstWhereOrNull((e) => e.name == value);
                            context.read<TasksBloc>().add(
                              ChangeStatusValue(value: matchType ?? TasksStatus.pending, taskId: list[index].id ?? ''),
                            );
                          },
                          tabIndex: 0,
                        ),
                  ),
                  const SliverGap(Spacing.normal),
                ],
              ),
            ),
          ),
        );
  }
}

class _LogsTabView extends StatelessWidget {
  const _LogsTabView();

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;

    final list = context.select<LogsBloc, List<ScheduleTaskResponse>>((value) => value.state.data);

    final state = context.read<LogsBloc>().state;

    return (list.isEmpty || state.loading)
        ? EmptyStateView<LogsBloc>(
          loadingWidget: ListView.separated(
            separatorBuilder: (context, index) {
              return const Gap(Spacing.large);
            },
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 14),
            itemCount: 20,
            physics: const NeverScrollableScrollPhysics(),
            shrinkWrap: true,
            itemBuilder: (_, __) => const TaskLogsItemShimmer(tabIndex: 1),
          ),
          onRetry: () => context.read<LogsBloc>().add(const FetchPaginationList()),
          placeholder: EmptyDataView(
            icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
            title: AppLocalizations.of(context).noLogsListFound,
          ),
        )
        : RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () {
            context.read<LogsBloc>().add(const RefreshPaginationList());
            return Future.value();
          },
          child: LoadMoreListener(
            onScrollToEnd: () => context.read<LogsBloc>().add(const LoadMorePaginationList()),
            child: SafeArea(
              child: CustomScrollView(
                slivers: [
                  const SliverGap(Spacing.normal),
                  SliverTaskList(
                    itemCount: list.length,
                    itemBuilder:
                        (context, index) => TaskLogsItemView(
                          data: list[index],
                          onAttachNotesDocuments: () {
                            // context.push('${context.currentPath}/notes-documents', extra: list[index].id);
                          },
                          onChanged: (p0) {},
                          tabIndex: 1,
                        ),
                  ),
                  const SliverGap(Spacing.normal),
                ],
              ),
            ),
          ),
        );
  }
}
