import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../logic/user_profile/user_profile_bloc.dart';

class TaskListScreen extends StatelessWidget {
  const TaskListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<TaskListBloc>(
      create:
          (context) => TaskListBloc(
            const TaskListState(),
            taskRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _TaskListView(),
    );
  }
}

class _TaskListView extends StatefulWidget {
  const _TaskListView();

  @override
  State<_TaskListView> createState() => _TaskListViewState();
}

class _TaskListViewState extends State<_TaskListView> with TickerProviderStateMixin {
  @override
  void initState() {
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<TaskListBloc, List<TaskResponseData>>((value) => value.state.data);
    final state = context.read<TaskListBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.taskList),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.taskMainList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<TaskListBloc>(
                  loadingWidget: ListView.separated(
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 14),
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const TaskListItemShimmer(),
                  ),
                  onRetry: () => context.read<TaskListBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noTaskListFound,
                    description: localizations.addTaskDesc,
                  ),
                ),
              )
              : RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  context.read<TaskListBloc>().add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<TaskListBloc>().add(const LoadMorePaginationList()),
                  child: SafeArea(
                    child: CustomScrollView(
                      slivers: [
                        const SliverGap(Spacing.normal),
                        SliverTaskList(
                          itemCount: list.length,
                          itemBuilder:
                              (context, index) => TaskListItemView(
                                data: list[index],
                                showDeleteButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.taskMainDelete.key))
                                        : true,
                                showEditButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.taskMainUpdate.key))
                                        : true,
                                onEditTap:
                                    () => context
                                        .push(
                                          '${context.currentPath}/add-task',
                                          extra: TaskResponseData(
                                            id: list[index].id,
                                            moduleType: FormActionType.edit.value,
                                            title: list[index].title,
                                            guard: list[index].guard,
                                            type: list[index].type,
                                            startDate: list[index].startDate,
                                            endDate: list[index].endDate,
                                            description: list[index].description,
                                            taskDocument: list[index].taskDocument,
                                          ),
                                        )
                                        .then((value) {
                                          if (value == true && context.mounted) {
                                            context.read<TaskListBloc>().add(const RefreshPaginationList());
                                          }
                                        }),
                                onDeleteTap:
                                    () => onDeleteTask(
                                      context,
                                      onTap: () {
                                        context.read<TaskListBloc>().add(
                                          DeleteTaskList(list[index].id ?? '', () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.taskDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                        context.pop();
                                      },
                                    ),
                              ),
                        ),
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                ),
              ),
      floatingActionButton:
          {UserType.supervisor}.contains(userType) && !(rolePermissionList.contains(RolePermissionEnum.taskMainAdd.key))
              ? const SizedBox.shrink()
              : CommonFloatingButton(
                onPressed:
                    () => context
                        .push(
                          '${context.currentPath}/add-task',
                          extra: TaskResponseData(moduleType: FormActionType.add.value),
                        )
                        .then((value) {
                          if (value == true && context.mounted) {
                            context.read<TaskListBloc>().add(const RefreshPaginationList());
                          }
                        }),
              ),
    );
  }
}
