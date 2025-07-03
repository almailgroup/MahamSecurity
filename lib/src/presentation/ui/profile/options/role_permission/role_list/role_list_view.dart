import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/logic/role_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/logic/role_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/logic/role_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/user_profile/user_profile_bloc.dart';

enum RoleActionType {
  add('Add'),
  edit('Edit');

  final String? value;

  const RoleActionType(this.value);
}

class AddRoleArgs {
  final String? roleId;
  final String? roleName;
  final String? moduleType;

  const AddRoleArgs({this.roleId, this.roleName, this.moduleType});
}

class RoleListView extends StatelessWidget {
  const RoleListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => RoleListBloc(
            const RoleListState(),
            rolePermissionRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _RoleListView(),
    );
  }
}

class _RoleListView extends StatefulWidget {
  const _RoleListView();

  @override
  State<_RoleListView> createState() => _RoleListViewState();
}

class _RoleListViewState extends State<_RoleListView> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<RoleListBloc, List<RoleListResponse>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final state = context.read<RoleListBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).roleList),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.supervisorRoleList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<RoleListBloc>(
                  loadingWidget: ListView.separated(
                    padding: PaddingValue.large,
                    itemCount: 10,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const RoleItemShimmer(),
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                  ),
                  onRetry: () => context.read<RoleListBloc>().add(const FetchPaginationList()),
                  placeholder: SafeArea(
                    minimum: const EdgeInsets.all(Spacing.xLarge),
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: localizations.noRoleListFound,
                      description: localizations.addRoleUsingTheBottomRightButton,
                    ),
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<RoleListBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<RoleListBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              SliverRoleList(
                                itemCount: list.length,
                                itemBuilder:
                                    (context, index) => RoleItemView(
                                      showDeleteButton:
                                          {UserType.supervisor}.contains(userType)
                                              ? (rolePermissionList.contains(
                                                RolePermissionEnum.supervisorRoleDelete.key,
                                              ))
                                              : true,
                                      showEditButton:
                                          {UserType.supervisor}.contains(userType)
                                              ? (rolePermissionList.contains(
                                                RolePermissionEnum.supervisorRoleUpdate.key,
                                              ))
                                              : true,
                                      isActiveBool: list[index].status == ActiveStatus.active.value,
                                      data: list[index],
                                      onTapEdit: () {
                                        context
                                            .push(
                                              '${context.currentPath}/add-role',
                                              extra: AddRoleArgs(
                                                moduleType: RoleActionType.edit.value,
                                                roleId: list[index].id,
                                                roleName: list[index].roleName,
                                              ),
                                            )
                                            .then((value) {
                                              if (value == true && context.mounted) {
                                                context.read<RoleListBloc>().add(const RefreshPaginationList());
                                              }
                                            });
                                      },
                                      onTapDelete: () {
                                        context.pop();
                                        context.read<RoleListBloc>().add(
                                          DeleteRoleData(list[index].id, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.roleDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                      },
                                      onTapActiveInactive: () {
                                        onActiveInActiveRole(
                                          l10n: localizations,
                                          context: context,
                                          onTap: () {
                                            context.pop();
                                            context.read<RoleListBloc>().add(UpdateRoleStatus(list[index].id));
                                          },
                                          isActive: list[index].status == 1 ? true : false,
                                        );
                                      },
                                    ),
                              ),
                              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),
      floatingActionButton:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.supervisorRoleAdd.key))
              ? null
              : Padding(
                padding: EdgeInsets.only(bottom: context.bottomPadding),
                child: CommonFloatingButton(
                  onPressed: () {
                    context
                        .push(
                          '${context.currentPath}/add-role',
                          extra: AddRoleArgs(moduleType: RoleActionType.add.value),
                        )
                        .then((value) {
                          if (value == true && context.mounted) {
                            context.read<RoleListBloc>().add(const RefreshPaginationList());
                          }
                        });
                  },
                ),
              ),
    );
  }
}
