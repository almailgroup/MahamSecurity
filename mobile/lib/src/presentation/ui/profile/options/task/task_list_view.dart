import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_list_site_tab_body.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_list_tab_body.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_bloc.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_state.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks_logs_view.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class TaskListScreen extends StatelessWidget {
  const TaskListScreen({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    final userData = context.read<UserProfileBloc>().state.data;
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSiteRole = userType == UserType.siteSupervisor;
    final filterByWorkforce =
        userType == UserType.company ||
        userType == UserType.companyRole ||
        userType == UserType.siteManagement ||
        userType == UserType.subAdmin;

    return MultiBlocProvider(
      providers: [
        BlocProvider<TasksBloc>(
          create: (context) => TasksBloc(
            const TasksState(args: TasksLogsArgument(isShowLeading: false)),
            taskRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          )..add(const FetchPaginationList()),
        ),
        BlocProvider<EmployeeTaskListBloc>(
          create: (context) => EmployeeTaskListBloc(
            const TaskListState(),
            taskRepository: RepositoryProvider.of(context),
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
            isSiteRole: isSiteRole,
            filterByWorkforce: filterByWorkforce,
            initialSite: initialSite,
          )..add(const GetGuardList()),
        ),
      ],
      child: const _TaskListView(),
    );
  }
}

class _TaskListView extends StatefulWidget {
  const _TaskListView();

  @override
  State<_TaskListView> createState() => _TaskListViewState();
}

class _TaskListViewState extends State<_TaskListView> {
  late final ValueNotifier<bool> isExportingNotifier;

  @override
  void initState() {
    isExportingNotifier = ValueNotifier(false);
    super.initState();
  }

  @override
  void dispose() {
    isExportingNotifier.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.taskMainList.key);

    final dashboardSummary = context.select<DashboardSummaryBloc, DashboardSummaryModel?>((bloc) => bloc.state.summary);

    final isSiteRole = userType == UserType.siteSupervisor;
    final showWorkforceTabs =
        userType == UserType.company ||
        userType == UserType.companyRole ||
        userType == UserType.siteManagement ||
        userType == UserType.subAdmin;

    if (!isSiteRole) {
      final page = Scaffold(
        appBar: CustomAppBar(
          title: localizations.taskList,
          action: [
            if (canView)
              BlocBuilder<EmployeeTaskListBloc, PaginationListState<TaskResponseData>>(
                builder: (context, state) {
                  if (state.data.isEmpty) return const SizedBox.shrink();
                  return ExportPopupMenuButton(
                    isExportingNotifier: isExportingNotifier,
                    onSelected: (value) {
                      final bloc = context.read<EmployeeTaskListBloc>();
                      bloc.add(
                        ExportTaskListEvent(
                          exportType: value,
                          onStart: () {
                            if (mounted) isExportingNotifier.value = true;
                          },
                          onStop: () {
                            if (mounted) isExportingNotifier.value = false;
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
        body: SafeArea(
          top: false,
          child: Column(
            children: [
              if (showWorkforceTabs)
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, 0),
                  child: FillTabBar(
                    onTap: (index) {
                      final assigneeUserType = index == 1 ? UserType.siteSupervisor.value : UserType.guard.value;
                      context.read<EmployeeTaskListBloc>().applyWorkforceType(assigneeUserType);
                    },
                    tabs: [
                      Tab(text: localizations.employees),
                      Tab(text: localizations.siteSupervisors),
                    ],
                  ),
                ),
              const Expanded(child: TaskListTabBody<EmployeeTaskListBloc>()),
            ],
          ),
        ),
        floatingActionButton:
            isSupervisor &&
                (!rolePermissionList.contains(RolePermissionEnum.taskMainAdd.key) ||
                    !rolePermissionList.contains(RolePermissionEnum.taskMainList.key))
            ? const SizedBox.shrink()
            : CommonFloatingButton(
                onPressed: () {
                  final workforceType = context.read<EmployeeTaskListBloc>().selectUserType;
                  context
                      .push(
                        '${context.currentPath}/add-task',
                        extra: TaskResponseData(
                          moduleType: FormActionType.add.value,
                          userType: showWorkforceTabs ? workforceType : null,
                        ),
                      )
                      .then((value) {
                        if (value == true && context.mounted) {
                          context.read<EmployeeTaskListBloc>().add(const RefreshPaginationList());
                        }
                      });
                },
              ),
      );
      if (!showWorkforceTabs) return page;
      return DefaultTabController(length: 2, child: page);
    }

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: CustomAppBar(
          title: localizations.taskList,
          bottom: TabBar(
            labelColor: context.colorScheme.primary,
            unselectedLabelColor: context.colorScheme.onSurface,
            indicatorColor: context.colorScheme.primary,
            tabs: [
              Tab(
                child: TabBadgeText(text: localizations.site, count: dashboardSummary?.pendingSiteTasks),
              ),
              Tab(
                child: TabBadgeText(text: localizations.employee, count: dashboardSummary?.pendingEmployeeTasks),
              ),
            ],
          ),
          action: [
            if (canView)
              Builder(
                builder: (context) {
                  final tabController = DefaultTabController.of(context);
                  return AnimatedBuilder(
                    animation: tabController,
                    builder: (context, child) {
                      if (tabController.index == 0) {
                        return const SizedBox.shrink(); // Export not currently implemented for TasksBloc
                      }
                      return ExportPopupMenuButton(
                        isExportingNotifier: isExportingNotifier,
                        onSelected: (value) {
                          final bloc = context.read<EmployeeTaskListBloc>();
                          bloc.add(
                            ExportTaskListEvent(
                              exportType: value,
                              onStart: () {
                                if (mounted) isExportingNotifier.value = true;
                              },
                              onStop: () {
                                if (mounted) isExportingNotifier.value = false;
                              },
                              onSuccess: (filePath) => context.showExportSuccess(filePath),
                            ),
                          );
                        },
                      );
                    },
                  );
                },
              ),
          ],
        ),
        body: const SafeArea(
          top: false,
          child: TabBarView(children: [TaskListSiteTabBody(), TaskListTabBody<EmployeeTaskListBloc>()]),
        ),
        floatingActionButton:
            isSupervisor &&
                (!rolePermissionList.contains(RolePermissionEnum.taskMainAdd.key) ||
                    !rolePermissionList.contains(RolePermissionEnum.taskMainList.key))
            ? const SizedBox.shrink()
            : Builder(
                builder: (context) {
                  final tabController = DefaultTabController.of(context);
                  return AnimatedBuilder(
                    animation: tabController,
                    builder: (context, child) {
                      if (tabController.index == 0) {
                        return const SizedBox.shrink(); // Hide Add button on Site (Scheduled) tab
                      }
                      return CommonFloatingButton(
                        onPressed: () => context
                            .push(
                              '${context.currentPath}/add-task',
                              extra: TaskResponseData(
                                moduleType: FormActionType.add.value,
                                userType: UserType.guard.value,
                              ),
                            )
                            .then((value) {
                              if (value == true && context.mounted) {
                                context.read<EmployeeTaskListBloc>().add(const RefreshPaginationList());
                                context.read<TasksBloc>().add(const RefreshPaginationList());
                              }
                            }),
                      );
                    },
                  );
                },
              ),
      ),
    );
  }
}
