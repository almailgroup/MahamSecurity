import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/logic/supervisor_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/logic/supervisor_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/logic/supervisor_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/widget/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/user_profile/user_profile_bloc.dart';

class SupervisorListScreen extends StatelessWidget {
  const SupervisorListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<SupervisorListBloc>(
      create:
          (context) => SupervisorListBloc(
            const SupervisorListState(),
            rolePermissionRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _SupervisorListView(),
    );
  }
}

class _SupervisorListView extends StatefulWidget {
  const _SupervisorListView();

  @override
  State<_SupervisorListView> createState() => _SupervisorListViewState();
}

class _SupervisorListViewState extends State<_SupervisorListView> with TickerProviderStateMixin {
  @override
  void initState() {
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<SupervisorListBloc, List<SupervisorResponseData>>((value) => value.state.data);
    final state = context.read<SupervisorListBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.supervisorsList),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.supervisorList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<SupervisorListBloc>(
                  loadingWidget: ListView.separated(
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: 14),
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const SupervisorListItemShimmer(),
                  ),
                  onRetry: () => context.read<SupervisorListBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noSupervisorListFound,
                    description: localizations.noSupervisorDesc,
                  ),
                ),
              )
              : RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  context.read<SupervisorListBloc>().add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<SupervisorListBloc>().add(const LoadMorePaginationList()),
                  child: SafeArea(
                    child: CustomScrollView(
                      slivers: [
                        const SliverGap(Spacing.normal),
                        SliverSupervisorList(
                          itemCount: list.length,
                          itemBuilder:
                              (context, index) => SupervisorListItemView(
                                showDeleteButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.supervisorDelete.key))
                                        : true,
                                showEditButton:
                                    {UserType.supervisor}.contains(userType)
                                        ? (rolePermissionList.contains(RolePermissionEnum.supervisorUpdate.key))
                                        : true,
                                onTapActiveInactive: () {
                                  onActiveInActiveSupervisor(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<SupervisorListBloc>().add(
                                        ActiveDeActiveSupervisor(list[index].id.toString(), index),
                                      );
                                    },
                                    isActive: list[index].isActive == ActiveStatus.active.value,
                                  );
                                },
                                data: list[index],
                                onEditTap: () {
                                  context
                                      .push(
                                        '${context.currentPath}/add-supervisor',
                                        extra: list[index].copyWith(moduleType: FormActionType.edit.value),
                                      )
                                      .then((value) {
                                        if (value == true && context.mounted) {
                                          context.read<SupervisorListBloc>().add(const RefreshPaginationList());
                                        }
                                      });
                                },
                                onDeleteTap: () {
                                  onDeleteSupervisor(
                                    context,
                                    onTap: () {
                                      context.read<SupervisorListBloc>().add(
                                        DeleteSupervisor(list[index].id ?? '', () {
                                          showSuccessMessage(
                                            context: context,
                                            content: localizations.supervisorDeletedSuccessfully,
                                          );
                                        }),
                                      );
                                      context.pop();
                                    },
                                  );
                                },
                              ),
                        ),
                        SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                      ],
                    ),
                  ),
                ),
              ),
      floatingActionButton:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.supervisorAdd.key))
              ? null
              : CommonFloatingButton(
                onPressed:
                    () => context
                        .push(
                          '${context.currentPath}/add-supervisor',
                          extra: SupervisorResponseData(moduleType: FormActionType.add.value),
                        )
                        .then((value) {
                          if (value == true && context.mounted) {
                            context.read<SupervisorListBloc>().add(const RefreshPaginationList());
                          }
                        }),
              ),
    );
  }
}
