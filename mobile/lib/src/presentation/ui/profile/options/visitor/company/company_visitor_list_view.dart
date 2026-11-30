import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/services/network/request/guard.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/user_profile/user_profile_bloc.dart';

class CompanyVisitorListView extends StatelessWidget {
  const CompanyVisitorListView({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    final userData = RepositoryProvider.of<UserRepository>(context).getCurrentUser();
    final shouldFetchSiteList = UserType.fromValue(userData?.userType)?.showsSiteFilterInLists ?? false;

    return BlocProvider(
      create: (context) {
        final bloc = VisitorListBloc(
          const VisitorListState(),
          companyRepository: RepositoryProvider.of(context),
          guardRepository: RepositoryProvider.of(context),
          userRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          initialSite: initialSite,
        );
        if (shouldFetchSiteList) {
          bloc.add(const GetSiteList());
        }
        bloc.add(const GetGuardList());
        return bloc;
      },
      child: const _SecurityVisitorListView(),
    );
  }
}

class _SecurityVisitorListView extends StatefulWidget {
  const _SecurityVisitorListView();

  @override
  State<_SecurityVisitorListView> createState() => _SecurityVisitorListViewState();
}

class _SecurityVisitorListViewState extends State<_SecurityVisitorListView> {
  late final TextEditingController _searchController;
  late final ValueNotifier<bool> isExportingNotifier;

  @override
  void initState() {
    isExportingNotifier = ValueNotifier(false);
    _searchController = TextEditingController();
    super.initState();
  }

  @override
  void dispose() {
    isExportingNotifier.dispose();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<VisitorListBloc, List<VisitorData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSite = {UserType.siteSupervisor}.contains(userType);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.visitorList.key);
    final bloc = context.read<VisitorListBloc>();
    final loading = context.select<VisitorListBloc, bool>((value) => value.state.loading);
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
                child: BlocSelector<VisitorListBloc, PaginationListState<VisitorData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchVisitorList(value)),
                      onTapFilter: () async {
                        final result = await showFilterVisitorDialog(
                          context: context,
                          selectSite: bloc.selectSite,
                          selectGuard: bloc.selectGuard,
                          siteList: bloc.siteList ?? [],
                          guardList: bloc.guardList ?? [],
                          fromDate: bloc.fromDate,
                          toDate: bloc.toDate,
                          isGuard: false,
                          showSiteFilter: bloc.initialSite == null && (userType?.showsSiteFilterInLists ?? false),
                          hasAppliedFilters: isFilterApplied,
                        );
                        if (result == null) return;
                        if (result.reset) {
                          bloc.add(const ClearVisitorFilters());
                          return;
                        }
                        bloc.add(
                          OnApplyFilterEvent(
                            selectSite: result.selectSite,
                            selectGuard: result.selectGuard,
                            fromDate: result.fromDate,
                            toDate: result.toDate,
                          ),
                        );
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
                            VisitorSiteList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                final item = list[index];
                                return VisitorItemView(
                                  data: item,
                                  showDeleteButton: isSupervisor
                                      ? (rolePermissionList.contains(RolePermissionEnum.visitorDelete.key))
                                      : isSite
                                      ? false
                                      : true,
                                  showEditButton: false,
                                  onTapDetail: () {
                                    context.push('${context.currentPath}/visitor-detail', extra: item).then((result) {
                                      if (!context.mounted) return;
                                      if (result == true) {
                                        context.read<VisitorListBloc>().add(const RefreshPaginationList());
                                      } else if (result is String && result.startsWith('deleted:')) {
                                        final deletedId = result.split(':').last;
                                        context.read<VisitorListBloc>().add(
                                          DeleteVisitor(deletedId, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: l10n.visitorDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                      }
                                    });
                                  },
                                  onTapEdit: () {
                                    context
                                        .push(
                                          '${context.currentPath}/visitor-entry',
                                          extra: AddVisitorArgs(
                                            moduleType: VisitorType.edit.value,
                                            purpose: item.purpose,
                                            reason: item.reason,
                                            notes: item.notes,
                                            mobile: item.mobile,
                                            name: item.name,
                                            checkOut: item.checkOut,
                                            checkIn: item.checkIn,
                                            vehicleNo: item.vehicleNo,
                                            civilId: item.civilId,
                                            passportNumber: item.passportNumber,
                                            visitorId: item.id,
                                            email: item.email,
                                            documentImage:
                                                item.documentImageUrl != null && item.documentImageUrl!.isNotEmpty
                                                ? VisitorFileData(
                                                    fileUrl: item.documentImageUrl!,
                                                    fileType: 'image/jpeg',
                                                    fileSize: 0,
                                                  )
                                                : null,
                                            hasVehicle: item.vehicles?.isNotEmpty ?? false,
                                            existingVehicles:
                                                item.vehicles
                                                    ?.map(
                                                      (v) => ExistingVehicleArg(
                                                        id: v.id ?? '',
                                                        vehicleNo: v.vehicleNo ?? '',
                                                        vehicleImageUrl: v.vehicleImageUrl,
                                                      ),
                                                    )
                                                    .toList() ??
                                                const [],
                                            civilIdImages: item.civilIdImages,
                                            passportImages: item.passportImages,
                                          ),
                                        )
                                        .then((value) {
                                          if (value == true && context.mounted) {
                                            return context.read<VisitorListBloc>().add(const RefreshPaginationList());
                                          }
                                        });
                                  },
                                  onTapDelete: () {
                                    onDeleteSite(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<VisitorListBloc>().add(
                                          DeleteVisitor(item.id, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: l10n.visitorDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                      },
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
      appBar: CustomAppBar(
        title: l10n.visitorScreenTitle,
        action: [
          if (canView)
            BlocBuilder<VisitorListBloc, PaginationListState<VisitorData>>(
              builder: (context, state) {
                if (state.data.isEmpty) return const SizedBox.shrink();
                return ExportPopupMenuButton(
                  isExportingNotifier: isExportingNotifier,
                  onSelected: (value) {
                    bloc.add(
                      ExportVisitorListEvent(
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
      body: SafeArea(top: false, child: buildBody()),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const VisitorItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noVisitorFound,
      description: l10n.showVisitorListDesc,
    );
  }

  Widget _buildBottomLoader(List<VisitorData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<VisitorListBloc, bool>((value) => value.state.reachAtEnd);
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
