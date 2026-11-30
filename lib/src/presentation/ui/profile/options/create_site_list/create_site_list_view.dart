import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_change_password_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/logic/create_site_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/logic/create_site_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/create_site_list_bloc.dart';

class CreateSiteListView extends StatelessWidget {
  const CreateSiteListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => CreateSiteListBloc(
        const CreateSiteListState(),
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _CreateSiteListView(),
    );
  }
}

class _CreateSiteListView extends StatefulWidget {
  const _CreateSiteListView();

  @override
  State<_CreateSiteListView> createState() => __CreateSiteListViewState();
}

class __CreateSiteListViewState extends State<_CreateSiteListView> {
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
    final list = context.select<CreateSiteListBloc, List<SiteData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<CreateSiteListBloc>();
    final loading = context.select<CreateSiteListBloc, bool>((value) => value.state.loading);
    final l10n = context.localizations;
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.siteList.key);
    final canViewDetails = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.siteView.key);

    final localizations = context.localizations;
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
                child: BlocSelector<CreateSiteListBloc, PaginationListState<SiteData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchSite(value)),
                      onTapFilter: () async {
                        final result = await siteFilterStatusDialog(
                          context: context,
                          selectStatus: bloc.selectStatus?.getLocalizedValue(),
                          hasAppliedFilters: isFilterApplied,
                        );
                        if (result == null) return;
                        if (result['reset'] == true) {
                          bloc.add(const ClearSiteFilters());
                          return;
                        }
                        bloc.add(ChangeStatusEvent(selectStatus: result['status'] as String?));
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
                            SliverSiteList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                return SiteItemView(
                                  data: list[index],
                                  showDeleteButton: isSupervisor
                                      ? (rolePermissionList.contains(RolePermissionEnum.siteDelete.key))
                                      : true,
                                  showEditButton: isSupervisor
                                      ? (rolePermissionList.contains(RolePermissionEnum.siteUpdate.key))
                                      : true,
                                  showChangePasswordButton: isSupervisor
                                      ? (rolePermissionList.contains(
                                          RolePermissionEnum.supervisorSiteChangesPassword.key,
                                        ))
                                      : true,
                                  onTapDetail: canViewDetails
                                      ? () => context.push('${context.currentPath}/site-detail', extra: list[index])
                                      : null,
                                  onTapEdit: () => context
                                      .push(
                                        '${context.currentPath}/add-site',
                                        extra: AddSiteArgs(
                                          siteId: list[index].id,
                                          moduleType: AddSiteType.edit.value,
                                          mobile: list[index].mobile,
                                          name: list[index].name,
                                          address: list[index].address?.fullAddress,
                                          email: list[index].email,
                                          zipcode: list[index].address?.zipCode,
                                          countryId: list[index].address?.country,
                                          city: list[index].address?.city,
                                          state: list[index].address?.state,
                                          street: list[index].address?.street,
                                          country: list[index].address?.country,
                                          radius: list[index].allowedRadius,
                                          latLng: LatLng(
                                            list[index].location?.coordinates.last ?? 0,
                                            list[index].location?.coordinates.first ?? 0,
                                          ),
                                          displayAddress: list[index].address?.displayAddress ?? '',
                                        ),
                                      )
                                      .then((value) {
                                        if (value == true && context.mounted) {
                                          context.read<CreateSiteListBloc>().add(const RefreshPaginationList());
                                        }
                                      }),
                                  onTapDelete: () {
                                    onDeleteSite(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<CreateSiteListBloc>().add(
                                          DeleteSiteList(list[index].id, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.siteDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                      },
                                    );
                                  },
                                  onTapChangePassword: () {
                                    presentGuardPasswordChangeFlow(
                                      context,
                                      userId: list[index].id,
                                      userName: list[index].name ?? '',
                                    ).then((didChange) {
                                      if (didChange && context.mounted) {
                                        context.read<CreateSiteListBloc>().add(const RefreshPaginationList());
                                      }
                                    });
                                  },
                                  onTapActiveInactive: () {
                                    onActiveInActiveSite(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<CreateSiteListBloc>().add(
                                          ActiveDeActiveSiteList(list[index].id, index),
                                        );
                                      },
                                      isActive: list[index].isActive == ActiveStatus.active.value,
                                    );
                                  },
                                );
                              },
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
      appBar: CustomAppBar(title: localizations.siteList),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton:
          isSupervisor &&
              (!(rolePermissionList.contains(RolePermissionEnum.siteAdd.key)) ||
                  !(rolePermissionList.contains(RolePermissionEnum.siteList.key)))
          ? const SizedBox.shrink()
          : CommonFloatingButton(
              onPressed: () => context
                  .push('${context.currentPath}/add-site', extra: AddSiteArgs(moduleType: AddSiteType.add.value))
                  .then((value) {
                    if (value == true && context.mounted) {
                      context.read<CreateSiteListBloc>().add(const RefreshPaginationList());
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
      itemBuilder: (c, _) => const SiteItemShimmer(),
      separatorBuilder: (context, index) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noSiteYet,
      description: l10n.addSiteUsingTheBottomRightButton,
    );
  }

  Widget _buildBottomLoader(List<SiteData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<CreateSiteListBloc, bool>((value) => value.state.reachAtEnd);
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
