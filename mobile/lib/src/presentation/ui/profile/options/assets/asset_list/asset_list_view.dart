import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_category/widgets/asset_category_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/add_asset_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_filter_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_history_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/assign_asset_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/reassign_asset_sheet.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AssetListScreen extends StatelessWidget {
  const AssetListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = context.read<UserProfileBloc>().state.data;
    final isGuard = userData?.userType == UserType.guard.value;
    return BlocProvider(
      create: (context) => AssetListBloc(
        const PaginationListState<AssetModel>(),
        repository: RepositoryProvider.of<AssetRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        assignedToGuardId: isGuard ? userData?.id : null,
      ),
      child: const _AssetListBody(),
    );
  }
}

class _AssetListBody extends StatefulWidget {
  const _AssetListBody();

  @override
  State<_AssetListBody> createState() => _AssetListBodyState();
}

class _AssetListBodyState extends State<_AssetListBody> {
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

  Future<void> _openAdd({AssetModel? asset}) async {
    await showAddAssetSheet(context, asset: asset);
  }

  Future<void> _openAssign({AssetModel? asset}) async {
    await showAssignAssetSheet(context, defaultAsset: asset);
  }

  Future<void> _openDetails(AssetModel asset) async {
    await context.push<bool>('${context.currentPath}/asset-details', extra: asset);
    if (!mounted) return;
    context.read<AssetListBloc>().add(const RefreshPaginationList(showLoader: false));
  }

  Future<void> _openReassign(AssetModel asset) async {
    final userType = UserType.values.firstWhereOrNull(
      (element) => element.value == context.read<UserProfileBloc>().state.data?.userType,
    );
    if (userType == UserType.guard) {
      await showReassignAssetSheet(context, asset: asset);
      return;
    }
    await showAssignAssetSheet(context, defaultAsset: asset, mode: AssetAssignMode.reassign);
  }

  Future<void> _openHistory(AssetModel asset) async {
    await showAssetHistorySheet(context, asset: asset);
  }

  Future<void> _returnAsset(AssetModel asset) async {
    final l10n = context.localizations;
    final userType = UserType.values.firstWhereOrNull(
      (element) => element.value == context.read<UserProfileBloc>().state.data?.userType,
    );
    final isSite = userType == UserType.siteSupervisor;
    final isGuard = userType == UserType.guard;
    await confirmReturnAsset(
      context: context,
      l10n: l10n,
      showReturnToOptions: isGuard,
      description: isSite && asset.isWithEmployee ? l10n.assetReturnDescSite : l10n.assetReturnDesc,
      onConfirm: (notes, {returnTo}) async {
        context.pop();
        final success = await context.read<AssetListBloc>().returnAsset(asset: asset, notes: notes, returnTo: returnTo);
        if (!mounted) return;
        if (success) {
          showSuccessMessage(context: context, content: l10n.assetReturnedSuccessfully);
        }
      },
    );
  }

  Future<void> _deleteAsset(AssetModel asset) async {
    final l10n = context.localizations;
    await confirmDeleteAsset(
      context: context,
      l10n: l10n,
      onTap: () async {
        context.pop();
        final success = await context.read<AssetListBloc>().deleteAsset(id: asset.id);
        if (!mounted) return;
        if (success) {
          showSuccessMessage(context: context, content: l10n.assetDeletedSuccessfully);
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<AssetListBloc>();
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final isCompany = userType == UserType.company;
    final isSite = userType == UserType.siteSupervisor;
    final isGuard = userType == UserType.guard;
    final canView = isGuard || !isSupervisor || rolePermissionList.contains(RolePermissionEnum.assetList.key);
    final canAdd =
        !isGuard && !isSite && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.assetAdd.key));
    final canUpdate =
        !isGuard && !isSite && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.assetUpdate.key));
    final canAssign = !isGuard && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.assetAssign.key));
    final canDelete =
        !isGuard && !isSite && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.assetDelete.key));
    final canReassign =
        isSite ||
        isGuard ||
        isCompany ||
        (isSupervisor && rolePermissionList.contains(RolePermissionEnum.assetAssign.key));
    final canViewHistory = isCompany || (isSupervisor && rolePermissionList.contains(RolePermissionEnum.assetView.key));
    final canEmployeeReturn = isGuard && (userData?.canReturnAssignedAssets ?? false);
    final canOpenDetails = canOpenAssetDetails(userType: userType, rolePermissions: rolePermissionList);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.assets),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: l10n.assets),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
              child: Column(
                children: [
                  BlocSelector<AssetListBloc, PaginationListState<AssetModel>, bool>(
                    selector: (_) => bloc.isFilterApplied,
                    builder: (context, isFilterApplied) {
                      return SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: isFilterApplied,
                        onChanged: (value) => bloc.add(SearchAssetList(value)),
                        onTapFilter: isGuard
                            ? null
                            : () async {
                                final result = await showAssetFilterDialog(
                                  context: context,
                                  selectedStatus: bloc.statusFilter,
                                  selectedCategoryId: bloc.categoryFilter,
                                  selectedCondition: bloc.conditionFilter,
                                  selectedSiteId: bloc.siteFilter,
                                  showSiteFilter: !isSite,
                                  onClearFilter: isFilterApplied ? () => bloc.add(const ClearAssetFilters()) : null,
                                );
                                if (result == null) return;
                                bloc.add(
                                  ApplyAssetFilter(
                                    status: result['status'] as int?,
                                    categoryId: result['categoryId'] as String?,
                                    condition: result['condition'] as int?,
                                    siteId: result['siteId'] as String?,
                                  ),
                                );
                              },
                      );
                    },
                  ),
                  if (isSite && canAssign) ...[
                    const Gap(Spacing.medium),
                    Align(
                      alignment: AlignmentDirectional.centerEnd,
                      child: ElevatedButton(
                        onPressed: _openAssign,
                        style: ElevatedButtonPrimaryStyle(context, expanded: false),
                        child: Text(l10n.assetAssignToEmployee),
                      ),
                    ),
                  ],
                  if (canAssign || canAdd) ...[
                    const Gap(Spacing.medium),
                    Row(
                      children: [
                        if (canAssign)
                          Expanded(
                            child: ElevatedButton(
                              onPressed: _openAssign,
                              style: canAdd
                                  ? ElevatedButtonSecondaryStyle(context)
                                  : ElevatedButtonPrimaryStyle(context),
                              child: Text(l10n.assignAsset),
                            ),
                          ),
                        if (canAssign && canAdd) const Gap(Spacing.small),
                        if (canAdd)
                          Expanded(
                            child: ElevatedButton(
                              onPressed: _openAdd,
                              style: ElevatedButtonPrimaryStyle(context),
                              child: Text(l10n.addAsset),
                            ),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
            Expanded(
              child: BlocBuilder<AssetListBloc, PaginationListState<AssetModel>>(
                builder: (context, state) {
                  final loading = state.loading;
                  final list = state.data;
                  final error = state.error;

                  if (error != null && list.isEmpty && !loading) {
                    return Center(
                      child: DataErrorView(error: error, onRetry: () => bloc.add(const RefreshPaginationList())),
                    );
                  }

                  if (loading && list.isEmpty) {
                    return ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                      itemCount: 8,
                      physics: const NeverScrollableScrollPhysics(),
                      itemBuilder: (context, index) => const AssetListItemShimmer(),
                      separatorBuilder: (context, index) => const Gap(Spacing.large),
                    );
                  }

                  if (list.isEmpty) {
                    return EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                      title: l10n.noAssetsFound,
                      description: isGuard ? l10n.noAssignedAssetsFoundDesc : l10n.noAssetsFoundDesc,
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
                      child: CustomScrollView(
                        slivers: [
                          SliverPadding(
                            padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                            sliver: SliverList.separated(
                              itemCount: list.length,
                              separatorBuilder: (context, index) => const Gap(Spacing.medium),
                              itemBuilder: (context, index) {
                                final item = list[index];
                                return AssetListItem(
                                  item: item,
                                  isSiteActor: isSite,
                                  isCompanyActor: isCompany || isSupervisor,
                                  showStatusBadge: !isGuard,
                                  showActiveLabel: !isGuard,
                                  showViewDetails: canOpenDetails,
                                  showEdit: canUpdate,
                                  showAssign: canAssign,
                                  showReturn: canAssign || canEmployeeReturn,
                                  showReassign: canReassign,
                                  showHistory: canViewHistory,
                                  showDelete: canDelete,
                                  canToggleStatus: canUpdate,
                                  onTapViewDetails: () => _openDetails(item),
                                  onTapEdit: () => _openAdd(asset: item),
                                  onTapAssign: () => _openAssign(asset: item),
                                  onTapReturn: () => _returnAsset(item),
                                  onTapReassign: () => _openReassign(item),
                                  onTapHistory: () => _openHistory(item),
                                  onTapDelete: () => _deleteAsset(item),
                                  onTapActiveInactive: () {
                                    confirmToggleAssetCategoryStatus(
                                      context: context,
                                      l10n: l10n,
                                      isActive: item.isActiveStatus,
                                      title: item.isActiveStatus ? l10n.assetInactiveTitle : l10n.assetActiveTitle,
                                      description: item.isActiveStatus ? l10n.assetInactiveDesc : l10n.assetActiveDesc,
                                      onTap: () {
                                        context.pop();
                                        bloc.add(ToggleAssetActiveStatus(item.id, index));
                                      },
                                    );
                                  },
                                );
                              },
                            ),
                          ),
                          if (!state.reachAtEnd && list.isNotEmpty)
                            const SliverPadding(
                              padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                              sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                            ),
                          SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
