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
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_change_password_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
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
      create: (context) => SupervisorListBloc(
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
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<SupervisorListBloc, List<SupervisorResponseData>>((value) => value.state.data);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<SupervisorListBloc>();
    final loading = context.select<SupervisorListBloc, bool>((value) => value.state.loading);
    final l10n = context.localizations;
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.supervisorList.key);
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
                child: BlocSelector<SupervisorListBloc, PaginationListState<SupervisorResponseData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchSupervisorList(value)),
                      onTapFilter: () async {
                        final result = await commonFilterStatusDialog(
                          context: context,
                          selectStatus: bloc.selectStatus?.getLocalizedValue(),
                          onClearFilter: isFilterApplied
                              ? () => bloc.add(const ClearSupervisorFilters())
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
                            SliverSupervisorList(
                              itemCount: list.length,
                              itemBuilder: (context, index) => SupervisorListItemView(
                                showDeleteButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.supervisorDelete.key))
                                    : true,
                                showEditButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.supervisorUpdate.key))
                                    : true,
                                showChangePasswordButton: isSupervisor
                                    ? userData?.id != list[index].id
                                          ? (rolePermissionList.contains(
                                              RolePermissionEnum.supervisorSupervisorChangesPassword.key,
                                            ))
                                          : false
                                    : true,
                                onTapChangePassword: () {
                                  presentGuardPasswordChangeFlow(
                                    context,
                                    userId: list[index].id ?? '',
                                    userName: list[index].name ?? '',
                                  ).then((didChange) {
                                    if (didChange && context.mounted) {
                                      context.read<SupervisorListBloc>().add(const RefreshPaginationList());
                                    }
                                  });
                                },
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
      appBar: CustomAppBar(title: localizations.supervisorsList),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton:
          isSupervisor &&
              (!(rolePermissionList.contains(RolePermissionEnum.supervisorAdd.key)) ||
                  !(rolePermissionList.contains(RolePermissionEnum.supervisorList.key)))
          ? null
          : CommonFloatingButton(
              onPressed: () => context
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

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 20,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const SupervisorListItemShimmer(),
      separatorBuilder: (context, index) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noSupervisorListFound,
      description: l10n.noSupervisorDesc,
    );
  }

  Widget _buildBottomLoader(List<SupervisorResponseData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<SupervisorListBloc, bool>((value) => value.state.reachAtEnd);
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
