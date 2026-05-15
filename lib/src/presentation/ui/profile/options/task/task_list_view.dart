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
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/logic/task_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class TaskListScreen extends StatelessWidget {
  const TaskListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<TaskListBloc>(
      create: (context) => TaskListBloc(
        const TaskListState(),
        taskRepository: RepositoryProvider.of(context),
        guardRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(const GetGuardList()),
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
  late final TextEditingController _searchController;
  late DateTime joinDate;
  final userData = DependencyHelper.instance<LocalStorageService>().userData;

  @override
  void initState() {
    _searchController = TextEditingController();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    joinDate = DateTime.parse(userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '');
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<TaskListBloc, List<TaskResponseData>>((value) => value.state.data);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<TaskListBloc>();
    final isSupervisor = {UserType.supervisor}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.taskMainList.key);
    final loading = context.select<TaskListBloc, bool>((value) => value.state.loading);
    Widget buildBody() {
      if (!canView) {
        return const SizedBox.shrink();
      }
      return RefreshIndicator(
        displacement: mediaQueryPadding.top + Spacing.small,
        onRefresh: () {
          bloc.add(const RefreshPaginationList());
          return Future.value();
        },
        child: LoadMoreListener(
          onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                child: SearchTextField(
                  controller: _searchController,
                  onChanged: (value) => bloc.add(SearchTaskList(value)),
                  onTapFilter: () async {
                    Map<String, String?>? result = await filterTaskDialog(
                      context: context,
                      selectGuard: bloc.selectGuard?.name,
                      guardList: bloc.guardList?.map((element) => element.name!).toList() ?? [],
                      fromDateController: TextEditingController(text: bloc.startDate),
                      toDateController: TextEditingController(text: bloc.endDate),
                      joinDate: joinDate,
                      isGuard: false,
                      selectType: bloc.selectType.getLocalizedValue().toLowerCase().capitalize,
                    );
                    if (result == null) return;
                    bloc.add(
                      OnApplyFilterEvent(
                        selectType: result['selectType'],
                        selectGuard: result['selectGuard'],
                        startDate: result['fromDate'],
                        endDate: result['toDate'],
                      ),
                    );
                  },
                ),
              ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(localizations);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverTaskList(
                              itemCount: list.length,
                              itemBuilder: (context, index) => TaskListItemView(
                                data: list[index],
                                showDeleteButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.taskMainDelete.key))
                                    : true,
                                showEditButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.taskMainUpdate.key))
                                    : true,
                                onEditTap: () => context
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
                                onDeleteTap: () => onDeleteTask(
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
                            _buildBottomLoader(list),
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                          ],
                        ),
                      );
                    }
                  },
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(
        title: localizations.taskList,
        action: [
          BlocBuilder<TaskListBloc, PaginationListState<TaskResponseData>>(
            builder: (context, state) {
              final bloc = context.read<TaskListBloc>();
              if (!bloc.isFilterApplied) {
                return const SizedBox.shrink();
              }
              return TextButton(
                onPressed: () {
                  context.read<TaskListBloc>().add(const ClearTaskFilters());
                },
                child: Text(
                  context.localizations.clearFilters,
                  style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.primary),
                ),
              );
            },
          ),
        ],
      ),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: isSupervisor && !(rolePermissionList.contains(RolePermissionEnum.taskMainAdd.key))
          ? const SizedBox.shrink()
          : CommonFloatingButton(
              onPressed: () => context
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

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const TaskListItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noTaskListFound,
      description: l10n.addTaskDesc,
    );
  }

  Widget _buildBottomLoader(List<TaskResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<TaskListBloc, bool>((value) => value.state.reachAtEnd);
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
    );
  }
}
