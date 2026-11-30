import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_event.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_change_password_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/widget/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/logic/site_supervisor_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/site_supervisor/widget/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class SiteSupervisorListScreen extends StatelessWidget {
  const SiteSupervisorListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<SiteSupervisorListBloc>(
      create: (context) => SiteSupervisorListBloc(
        const PaginationListState(),
        gateway: RepositoryProvider.of<SiteSupervisorRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _SiteSupervisorListView(),
    );
  }
}

class _SiteSupervisorListView extends StatefulWidget {
  const _SiteSupervisorListView();

  @override
  State<_SiteSupervisorListView> createState() => _SiteSupervisorListViewState();
}

class _SiteSupervisorListViewState extends State<_SiteSupervisorListView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    _searchController = TextEditingController();
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final userType = context.read<UserProfileBloc>().state.data?.userType;
      if (userType != UserType.companyRole.value) return;
      context.read<UserProfileBloc>().add(const GetRolePermission());
    });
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
    final list = context.select<SiteSupervisorListBloc, List<SiteSupervisorListItem>>((value) => value.state.data);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = userData?.userType;
    final bloc = context.read<SiteSupervisorListBloc>();
    final loading = context.select<SiteSupervisorListBloc, bool>((value) => value.state.loading);
    final canList = siteSupervisorActionAllowed(
      userType: userType,
      permissions: rolePermissionList,
      requiredKeys: [RolePermissionEnum.siteSupervisorList.key],
    );
    final canAdd = siteSupervisorActionAllowed(
      userType: userType,
      permissions: rolePermissionList,
      requiredKeys: [RolePermissionEnum.siteSupervisorList.key, RolePermissionEnum.siteSupervisorAdd.key],
    );
    final canUpdate = siteSupervisorActionAllowed(
      userType: userType,
      permissions: rolePermissionList,
      requiredKeys: [RolePermissionEnum.siteSupervisorList.key, RolePermissionEnum.siteSupervisorUpdate.key],
    );
    final canDelete = userType == UserType.company.value ||
        (userType == UserType.companyRole.value &&
            rolePermissionList.contains(RolePermissionEnum.siteSupervisorDelete.key));
    final canView = siteSupervisorActionAllowed(
      userType: userType,
      permissions: rolePermissionList,
      requiredKeys: [RolePermissionEnum.siteSupervisorList.key, RolePermissionEnum.siteSupervisorView.key],
    );
    final canChangePassword = siteSupervisorActionAllowed(
      userType: userType,
      permissions: rolePermissionList,
      requiredKeys: [RolePermissionEnum.siteSupervisorChangesPassword.key],
    );

    return Scaffold(
      appBar: CustomAppBar(title: localizations.siteSupervisorList),
      floatingActionButton: canAdd
          ? CommonFloatingButton(
              onPressed: () => context.push('${context.currentPath}/add').then((value) {
                if (value == true && context.mounted) {
                  context.read<SiteSupervisorListBloc>().add(const RefreshPaginationList());
                }
              }),
            )
          : null,
      body: SafeArea(
        top: false,
        child: !canList
            ? const AccessDeniedView()
            : RefreshIndicator(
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
                        child: BlocSelector<SiteSupervisorListBloc, PaginationListState<SiteSupervisorListItem>, bool>(
                          selector: (_) => bloc.isFilterApplied,
                          builder: (context, isFilterApplied) {
                            return SearchTextField(
                              controller: _searchController,
                              hasActiveFilter: isFilterApplied,
                              onChanged: (value) => bloc.add(SearchSiteSupervisorList(value)),
                              onTapFilter: () async {
                                final result = await commonFilterStatusDialog(
                                  context: context,
                                  selectStatus: bloc.selectStatus?.getLocalizedValue(),
                                  onClearFilter: isFilterApplied
                                      ? () => bloc.add(const ClearSiteSupervisorFilters())
                                      : null,
                                );
                                if (result == null) return;
                                bloc.add(ChangeSiteSupervisorStatusFilter(selectStatus: result));
                              },
                            );
                          },
                        ),
                      ),
                      Expanded(
                        child: Builder(
                          builder: (_) {
                            if (loading && list.isEmpty) {
                              return ListView.separated(
                                padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                                itemCount: 8,
                                physics: const NeverScrollableScrollPhysics(),
                                itemBuilder: (_, _) => const SupervisorListItemShimmer(),
                                separatorBuilder: (_, _) => const Gap(Spacing.large),
                              );
                            }
                            if (list.isEmpty) {
                              return EmptyDataView(
                                icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                                title: localizations.noSiteSupervisorListFound,
                                description: localizations.noSiteSupervisorDesc,
                              );
                            }
                            return Scrollbar(
                              child: CustomScrollView(
                                slivers: [
                                  SliverSafeArea(
                                    top: false,
                                    bottom: false,
                                    minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
                                    sliver: SliverList.separated(
                                      itemCount: list.length,
                                      separatorBuilder: (_, _) => const Gap(Spacing.normal),
                                      itemBuilder: (context, index) {
                                        final item = list[index];
                                        return SiteSupervisorListItemView(
                                          data: item,
                                          showViewButton: canView,
                                          showEditButton: canUpdate,
                                          showDeleteButton: canDelete,
                                          showChangePasswordButton: canChangePassword,
                                          showStatusButton: canUpdate,
                                          onViewTap: () => context.push('${context.currentPath}/details', extra: item.id),
                                          onEditTap: () {
                                            context.push('${context.currentPath}/add', extra: item.id).then((value) {
                                              if (value == true && context.mounted) {
                                                context.read<SiteSupervisorListBloc>().add(const RefreshPaginationList());
                                              }
                                            });
                                          },
                                          onDeleteTap: () {
                                            if (!canDelete) return;
                                            onDeleteSupervisor(
                                              context,
                                              onTap: () {
                                                context.read<SiteSupervisorListBloc>().add(
                                                  DeleteSiteSupervisor(item.id, () {
                                                    showSuccessMessage(
                                                      context: context,
                                                      content: localizations.siteSupervisorDeletedSuccessfully,
                                                    );
                                                  }),
                                                );
                                                context.pop();
                                              },
                                            );
                                          },
                                          onTapChangePassword: () {
                                            presentGuardPasswordChangeFlow(
                                              context,
                                              userId: item.id,
                                              userName: item.name ?? '',
                                            ).then((didChange) {
                                              if (didChange && context.mounted) {
                                                context.read<SiteSupervisorListBloc>().add(const RefreshPaginationList());
                                              }
                                            });
                                          },
                                          onTapActiveInactive: () {
                                            onActiveInActiveSupervisor(
                                              context,
                                              isActive: item.isActive == ActiveStatus.active.value,
                                              onTap: () {
                                                context.pop();
                                                context.read<SiteSupervisorListBloc>().add(
                                                  ToggleSiteSupervisorStatus(item.id, index),
                                                );
                                              },
                                            );
                                          },
                                        );
                                      },
                                    ),
                                  ),
                                  if (loading && list.isNotEmpty)
                                    const SliverToBoxAdapter(
                                      child: Padding(
                                        padding: EdgeInsets.all(Spacing.normal),
                                        child: Center(child: CircularProgressIndicator()),
                                      ),
                                    ),
                                  SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                                ],
                              ),
                            );
                          },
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
