import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_category/widgets/asset_category_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/add_asset_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_history_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_item.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/assign_asset_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/reassign_asset_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AssetDetailsView extends StatelessWidget {
  const AssetDetailsView({super.key, required this.asset});

  final AssetModel asset;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    if (!canOpenAssetDetails(userType: userType, rolePermissions: rolePermissionList)) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.assetDetails),
        body: const AccessDeniedView(),
      );
    }

    return BlocProvider(
      create: (context) => AssetDetailsCubit(
        repository: RepositoryProvider.of<AssetRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialAsset: asset,
      ),
      child: const _AssetDetailsBody(),
    );
  }
}

class _AssetDetailsBody extends StatefulWidget {
  const _AssetDetailsBody();

  @override
  State<_AssetDetailsBody> createState() => _AssetDetailsBodyState();
}

class _AssetDetailsBodyState extends State<_AssetDetailsBody> {
  String _formatDate(BuildContext context, DateTime? value) {
    if (value == null) return '—';
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    return value.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a');
  }

  Future<void> _edit(AssetModel asset) async {
    final cubit = context.read<AssetDetailsCubit>();
    await showAddAssetSheet(context, asset: asset, onSave: cubit.saveAsset);
  }

  Future<void> _assign(AssetModel asset) async {
    final cubit = context.read<AssetDetailsCubit>();
    await showAssignAssetSheet(context, defaultAsset: asset, onAssign: cubit.assignAssets);
  }

  Future<void> _reassign(AssetModel asset) async {
    final cubit = context.read<AssetDetailsCubit>();
    final userType = UserType.values.firstWhereOrNull(
      (element) => element.value == context.read<UserProfileBloc>().state.data?.userType,
    );
    if (userType == UserType.guard) {
      await showReassignAssetSheet(context, asset: asset, onReassign: cubit.reassignAsset);
      return;
    }
    await showAssignAssetSheet(
      context,
      defaultAsset: asset,
      mode: AssetAssignMode.reassign,
      onAssign: cubit.assignAssets,
    );
  }

  Future<void> _openHistory(AssetModel asset) async {
    await showAssetHistorySheet(context, asset: asset);
  }

  Future<void> _returnAsset(AssetModel asset) async {
    final l10n = context.localizations;
    final isSite =
        UserType.values.firstWhereOrNull(
          (element) => element.value == context.read<UserProfileBloc>().state.data?.userType,
        ) ==
        UserType.siteSupervisor;
    await confirmReturnAsset(
      context: context,
      l10n: l10n,
      description: isSite && asset.isWithEmployee ? l10n.assetReturnDescSite : l10n.assetReturnDesc,
      onConfirm: (notes, {returnTo}) async {
        context.pop();
        final success = await context.read<AssetDetailsCubit>().returnAsset(notes: notes);
        if (!mounted) return;
        if (success) {
          showSuccessMessage(context: context, content: l10n.assetReturnedSuccessfully);
        }
      },
    );
  }

  Future<void> _toggleStatus(AssetModel asset) async {
    final l10n = context.localizations;
    await confirmToggleAssetCategoryStatus(
      context: context,
      l10n: l10n,
      isActive: asset.isActiveStatus,
      title: asset.isActiveStatus ? l10n.assetInactiveTitle : l10n.assetActiveTitle,
      description: asset.isActiveStatus ? l10n.assetInactiveDesc : l10n.assetActiveDesc,
      onTap: () async {
        context.pop();
        await context.read<AssetDetailsCubit>().toggleActiveStatus();
      },
    );
  }

  Future<void> _delete(AssetModel asset) async {
    final l10n = context.localizations;
    await confirmDeleteAsset(
      context: context,
      l10n: l10n,
      onTap: () async {
        context.pop();
        final success = await context.read<AssetDetailsCubit>().deleteAsset();
        if (!mounted) return;
        if (success) {
          showSuccessMessage(context: context, content: l10n.assetDeletedSuccessfully);
          context.pop(true);
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final isCompany = userType == UserType.company;
    final isSite = userType == UserType.siteSupervisor;
    final isGuard = userType == UserType.guard;
    final canUpdate =
        !isGuard && !isSite && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.assetUpdate.key));
    final canAssign = !isGuard && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.assetAssign.key));
    final canDelete =
        !isGuard && !isSite && (!isSupervisor || rolePermissionList.contains(RolePermissionEnum.assetDelete.key));
    final canToggleStatus = canUpdate;
    final canReassign =
        isSite ||
        isGuard ||
        isCompany ||
        (isSupervisor && rolePermissionList.contains(RolePermissionEnum.assetAssign.key));
    final canViewHistory = isCompany || (isSupervisor && rolePermissionList.contains(RolePermissionEnum.assetView.key));

    List<_DetailsAction> actionsFor(AssetModel asset) {
      final canAssignThis = canAssign && asset.isActiveStatus && (isSite ? asset.isWithSite : asset.isAvailable);
      final canReturnThis = canAssign && asset.canReturn;
      final canReassignThis =
          canReassign && asset.showsReassign(isSiteActor: isSite, isCompanyActor: isCompany || isSupervisor);
      final canToggle = canToggleStatus && asset.isAvailable;
      final canDeleteThis = canDelete && asset.isAvailable;
      return [
        if (canViewHistory) _DetailsAction(label: l10n.assetHistory, onTap: () => _openHistory(asset)),
        if (canUpdate) _DetailsAction(label: l10n.edit, onTap: () => _edit(asset)),
        if (canAssignThis) _DetailsAction(label: l10n.assetAssign, onTap: () => _assign(asset)),
        if (canReturnThis) _DetailsAction(label: l10n.returnAsset, onTap: () => _returnAsset(asset)),
        if (canReassignThis) _DetailsAction(label: l10n.reassignAsset, onTap: () => _reassign(asset)),
        if (canToggle)
          _DetailsAction(label: asset.isActiveStatus ? l10n.inActive : l10n.active, onTap: () => _toggleStatus(asset)),
        if (canDeleteThis) _DetailsAction(label: l10n.delete, isDestructive: true, onTap: () => _delete(asset)),
      ];
    }

    return Scaffold(
      appBar: CustomAppBar(title: l10n.assetDetails),
      bottomNavigationBar: BlocBuilder<AssetDetailsCubit, AssetDetailsState>(
        builder: (context, state) {
          if (!state.loaded) return const SizedBox.shrink();
          final actions = actionsFor(state.asset);
          if (actions.isEmpty) return const SizedBox.shrink();
          return BottomButtonView(child: _DetailsActionButtons(actions: actions));
        },
      ),
      body: BlocBuilder<AssetDetailsCubit, AssetDetailsState>(
        builder: (context, state) {
          if (!state.loaded) {
            if (state.loading) return const Center(child: LoadingIndicator());
            return Center(
              child: DataErrorView(
                error: state.error ?? Exception(),
                onRetry: () => context.read<AssetDetailsCubit>().fetchDetails(),
              ),
            );
          }

          final asset = state.asset;
          final statusColor = AssetStatusHelper.color(asset.status, context);

          return SafeArea(
            top: false,
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(Spacing.large),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  CommonCard(
                    child: Padding(
                      padding: const EdgeInsets.all(Spacing.medium),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      asset.displayName,
                                      style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                                    ),
                                    const Gap(Spacing.xSmall),
                                    Text(
                                      asset.displaySerial,
                                      style: context.textTheme.bodyMedium?.copyWith(
                                        color: context.colorScheme.onSurface.applyOpacity(0.7),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              if (!(isSite && asset.isWithSite))
                                _DetailsStatusBadge(label: AssetStatusHelper.label(asset.status), color: statusColor),
                            ],
                          ),
                          const Gap(Spacing.large),
                          _DetailsRow(label: l10n.assetCategory, value: asset.displayCategory),
                          _DetailsRow(
                            label: l10n.assetCondition,
                            value: AssetStatusHelper.conditionLabel(asset.condition),
                          ),
                          _DetailsRow(
                            label: l10n.assetCurrentHolder,
                            value: asset.currentHolder(companyPoolLabel: l10n.assetCompanyPool),
                          ),
                          _DetailsRow(label: l10n.site, value: asset.displaySite),
                          _DetailsRow(label: l10n.createdByLabel, value: asset.displayAddedBy),
                          _DetailsRow(label: l10n.createdDate, value: _formatDate(context, asset.createdAt)),
                          _DetailsRow(label: l10n.assetDescription, value: asset.displayDescription),
                          if (asset.activeAssignmentLevel != null)
                            _DetailsRow(
                              label: l10n.assetActiveAssignment,
                              value: AssetStatusHelper.assignmentLevelLabel(asset.activeAssignmentLevel),
                            ),
                          if (asset.photos.isNotEmpty) ...[
                            const Gap(Spacing.small),
                            Text(
                              l10n.assetPhotos,
                              style: context.textTheme.labelSmall?.copyWith(
                                color: context.colorScheme.onSurface.applyOpacity(0.55),
                              ),
                            ),
                            const Gap(Spacing.small),
                            Wrap(
                              spacing: Spacing.small,
                              runSpacing: Spacing.small,
                              children: [
                                for (final photo in asset.photos)
                                  _AssetPhotoThumbnail(
                                    filePath: photo.path ?? '',
                                    onTap: () => showPenaltyImagePreview(context, photo.path ?? ''),
                                  ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                  const Gap(Spacing.large),
                  CommonCard(
                    child: Padding(
                      padding: const EdgeInsets.all(Spacing.medium),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            l10n.assetHistory,
                            style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                          ),
                          const CommonDivider(paddingSize: Spacing.medium),
                          if (state.loading)
                            const Padding(
                              padding: EdgeInsets.symmetric(vertical: Spacing.large),
                              child: LoadingIndicator(size: 30),
                            )
                          else if (asset.history.isEmpty)
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: Spacing.small),
                              child: Text(
                                l10n.assetNoHistory,
                                style: context.textTheme.bodyMedium?.copyWith(
                                  color: context.colorScheme.onSurface.applyOpacity(0.6),
                                ),
                              ),
                            )
                          else
                            AssetHistoryTimeline(
                              history: asset.history,
                              formatDate: (value) => _formatDate(context, value),
                            ),
                        ],
                      ),
                    ),
                  ),
                  const Gap(Spacing.large),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _AssetPhotoThumbnail extends StatelessWidget {
  const _AssetPhotoThumbnail({required this.filePath, required this.onTap});

  final String filePath;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final imageUrl = filePath.startsWith('http')
        ? filePath
        : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$filePath';

    return Material(
      color: context.colorScheme.surfaceContainerHighest,
      borderRadius: BorderRadius.circular(10),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: SizedBox(
          height: 72,
          width: 72,
          child: filePath.isEmpty
              ? const ImageFromAsset(AppImages.placeholder, fit: BoxFit.cover)
              : NetworkImageBuilder(
                  imageUrl: imageUrl,
                  preferThumbnail: true,
                  fit: BoxFit.cover,
                  height: 72,
                  width: 72,
                  placeholderBuilder: (context) => const ImageFromAsset(AppImages.placeholder, fit: BoxFit.cover),
                ),
        ),
      ),
    );
  }
}

class _DetailsAction {
  const _DetailsAction({required this.label, required this.onTap, this.isDestructive = false});

  final String label;
  final VoidCallback onTap;
  final bool isDestructive;
}

class _DetailsActionButtons extends StatelessWidget {
  const _DetailsActionButtons({required this.actions});

  final List<_DetailsAction> actions;

  @override
  Widget build(BuildContext context) {
    final rows = <List<_DetailsAction>>[];
    for (var i = 0; i < actions.length; i += 2) {
      rows.add(actions.sublist(i, i + 2 > actions.length ? actions.length : i + 2));
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var rowIndex = 0; rowIndex < rows.length; rowIndex++) ...[
          if (rowIndex > 0) const CommonDivider(paddingSize: Spacing.none),
          Row(
            children: [
              for (var actionIndex = 0; actionIndex < rows[rowIndex].length; actionIndex++) ...[
                if (actionIndex > 0)
                  CommonVerticalDivider(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                Expanded(
                  child: TextButton(
                    style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                    onPressed: rows[rowIndex][actionIndex].onTap,
                    child: Text(
                      rows[rowIndex][actionIndex].label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                      style: context.textTheme.bodyMedium?.copyWith(
                        color: rows[rowIndex][actionIndex].isDestructive
                            ? context.colorScheme.error
                            : context.colorScheme.onPrimaryContainer,
                      ),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ],
      ],
    );
  }
}

class _DetailsRow extends StatelessWidget {
  const _DetailsRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.medium),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.55)),
          ),
          const Gap(Spacing.xSmall),
          Text(value, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500)),
        ],
      ),
    );
  }
}

class _DetailsStatusBadge extends StatelessWidget {
  const _DetailsStatusBadge({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 4),
      decoration: BoxDecoration(color: color.applyOpacity(0.12), borderRadius: BorderRadius.circular(20)),
      child: Text(
        label,
        style: context.textTheme.labelSmall?.copyWith(color: color, fontWeight: FontWeight.w600),
      ),
    );
  }
}
