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
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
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
      create: (context) => RoleListBloc(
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
  late final TextEditingController _searchController;

  @override
  void initState() {
    _searchController = TextEditingController();
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<RoleListBloc, List<RoleListResponse>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<RoleListBloc>();
    final loading = context.select<RoleListBloc, bool>((value) => value.state.loading);
    final l10n = context.localizations;
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.supervisorRoleList.key);
    final canAdd = canView && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.supervisorRoleAdd.key));
    Widget buildBody() {
      if (!canView) {
        return const AccessDeniedView();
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
                child: BlocSelector<RoleListBloc, PaginationListState<RoleListResponse>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchRollList(value)),
                      onTapFilter: () async {
                        final result = await commonFilterStatusDialog(
                          context: context,
                          selectStatus: bloc.selectStatus?.getLocalizedValue(),
                          onClearFilter: isFilterApplied
                              ? () => bloc.add(const ClearRoleFilters())
                              : null,
                        );
                        if (result == null) return;
                        bloc.add(ChangeStatusEvent(selectStatus: result));
                      },
                    );
                  },
                ),
              ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading && list.isEmpty) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(l10n);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverRoleList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                final isMyRole = userData?.roleId != null && userData?.roleId == list[index].id;
                                return RoleItemView(
                                  showActiveInactiveButton: !isMyRole &&
                                      (isSupervisor
                                          ? rolePermissionList.contains(RolePermissionEnum.supervisorRoleUpdate.key)
                                          : true),
                                  showDeleteButton: !isMyRole &&
                                      (isSupervisor
                                          ? rolePermissionList.contains(RolePermissionEnum.supervisorRoleDelete.key)
                                          : true),
                                  showEditButton: !isMyRole &&
                                      (isSupervisor
                                          ? rolePermissionList.contains(RolePermissionEnum.supervisorRoleUpdate.key)
                                          : true),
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
                                );
                              },
                            ),
                            _buildBottomLoader(list),
                            SliverGap(mediaQueryPadding.bottom + (canAdd ? 88 : Spacing.normal)),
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
      appBar: CustomAppBar(title: AppLocalizations.of(context).roleList),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: canAdd
          ? CommonFloatingButton(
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
            )
          : null,
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 20,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const RoleItemShimmer(),
      separatorBuilder: (context, index) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noRoleListFound,
      description: l10n.addRoleUsingTheBottomRightButton,
    );
  }

  Widget _buildBottomLoader(List<RoleListResponse> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<RoleListBloc, bool>((value) => value.state.reachAtEnd);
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
