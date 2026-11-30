import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/main_navigation.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shifting_list/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'create_shifting/create_shifting_screen.dart';
import 'logic/shifting_list_bloc.dart';
import 'logic/shifting_list_event.dart';
import 'logic/shifting_list_state.dart';

class ShiftingListView extends StatelessWidget {
  const ShiftingListView({super.key, this.fromHomeView = false, this.initialSite});

  final bool fromHomeView;
  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ShiftingListBloc(
        const ShiftingListState(),
        companyRepository: RepositoryProvider.of(context),
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialSite: initialSite,
      ),
      child: _ShiftingListView(fromHomeView: fromHomeView),
    );
  }
}

class _ShiftingListView extends StatefulWidget {
  const _ShiftingListView({this.fromHomeView = false});

  final bool fromHomeView;

  @override
  State<_ShiftingListView> createState() => _ShiftingListViewState();
}

class _ShiftingListViewState extends State<_ShiftingListView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    _searchController = TextEditingController();
    context.read<ShiftingListBloc>().add(const GetShiftingFilterData());
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<ShiftingListBloc, List<ShiftingModel>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<ShiftingListBloc>();
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final isSiteUser = userType == UserType.siteSupervisor;
    final canManageShifts = !isSiteUser;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.shiftingList.key);
    final loading = context.select<ShiftingListBloc, bool>((value) => value.state.loading);
    Widget buildBody() {
      if (!canView) {
        if (!widget.fromHomeView) return const AccessDeniedView();
        return AccessDeniedView(
          action: EmptyViewAction(
            label: localizations.goBack,
            onPressed: () => context.read<MainNavigationBloc>().add(const MainNavigationBackPressed()),
          ),
        );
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
                child: BlocSelector<ShiftingListBloc, PaginationListState<ShiftingModel>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchShiftingList(value)),
                      onTapFilter: () async {
                        final result = await shiftingFilterStatusDialog(
                          context: context,
                          selectStatus: bloc.selectStatus?.getLocalizedValue(),
                          hasAppliedFilters: isFilterApplied,
                          showSiteFilter: bloc.initialSite == null && (userType?.showsSiteFilterInLists ?? false),
                          siteList: bloc.siteList.map((e) => e.name!).toList(),
                          selectSite: bloc.siteList.firstWhereOrNull((e) => e.id == bloc.siteId)?.name,
                        );
                        if (result == null) return;
                        if (result['reset'] == true) {
                          bloc.add(const ClearShiftingFilters());
                          return;
                        }
                        bloc.add(ChangeStatusEvent(
                          selectStatus: result['status'] as String?,
                          selectSite: result['selectSite'] as String?,
                        ));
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
                      return _buildEmptyPlaceholder(localizations, canManageShifts);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverShiftingList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                ShiftingModel shiftingModel = list[index];
                                return ShiftingItemView(
                                  showDeleteButton: canManageShifts &&
                                      (isSupervisor
                                          ? (rolePermissionList.contains(RolePermissionEnum.shiftingDelete.key))
                                          : true),
                                  showEditButton: canManageShifts &&
                                      (isSupervisor
                                          ? (rolePermissionList.contains(RolePermissionEnum.shiftingUpdate.key))
                                          : true),
                                  showActiveInactiveButton: canManageShifts,
                                  data: shiftingModel,
                                  onTapEdit: () => context
                                      .push(
                                        '${context.currentPath}/create-shifting',
                                        extra: CreateShiftingArgs(
                                          createShiftingType: CreateShiftingType.edit.name,
                                          toTime: shiftingModel.endTime,
                                          fromTime: shiftingModel.startTime,
                                          siteId: shiftingModel.site?.id,
                                          selectShiftingType: shiftingModel.shiftName,
                                          shiftingId: shiftingModel.id,
                                        ),
                                      )
                                      .then((value) {
                                        if (value == true && context.mounted) {
                                          context.read<ShiftingListBloc>().add(const RefreshPaginationList());
                                        }
                                      }),
                                  onTapDelete: () => onDeleteShifting(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<ShiftingListBloc>().add(
                                        DeleteShifting(shiftingModel.id, () {
                                          showSuccessMessage(
                                            context: context,
                                            content: localizations.shiftDeletedSuccessfully,
                                          );
                                        }),
                                      );
                                    },
                                  ),
                                  onTapActiveInactive: () {
                                    onActiveInActiveShift(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<ShiftingListBloc>().add(UpdateShifting(shiftingModel.id));
                                      },
                                      isActive: shiftingModel.isActive == ActiveStatus.active.value,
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
      appBar: CustomAppBar(title: localizations.shiftingList, showLeading: !widget.fromHomeView),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton:
          !canManageShifts ||
              (isSupervisor &&
                  (!(rolePermissionList.contains(RolePermissionEnum.shiftingAdd.key)) ||
                      !(rolePermissionList.contains(RolePermissionEnum.shiftingList.key))))
          ? null
          : Padding(
              padding: EdgeInsets.only(bottom: widget.fromHomeView ? context.bottomPadding : Spacing.none),
              child: CommonFloatingButton(
                onPressed: () => context
                    .push(
                      '${context.currentPath}/create-shifting',
                      extra: CreateShiftingArgs(selectShiftingType: CreateShiftingType.create.name),
                    )
                    .then((value) {
                      if (value == true && context.mounted) {
                        context.read<ShiftingListBloc>().add(const RefreshPaginationList());
                      }
                    }),
              ),
            ),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const ShiftingItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n, bool canManage) {
    return Center(
      child: SingleChildScrollView(
        physics: const NeverScrollableScrollPhysics(),
        child: EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.noShiftingListFound,
          description: canManage ? l10n.addShiftingUsingTheBottomRightButton : null,
        ),
      ),
    );
  }

  Widget _buildBottomLoader(List<ShiftingModel> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<ShiftingListBloc, bool>((value) => value.state.reachAtEnd);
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
