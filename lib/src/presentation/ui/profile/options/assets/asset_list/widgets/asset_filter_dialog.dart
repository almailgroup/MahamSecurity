import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/model/asset_category_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/asset_repository.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';

Future<Map<String, dynamic>?> showAssetFilterDialog({
  required BuildContext context,
  int? selectedStatus,
  String? selectedCategoryId,
  int? selectedCondition,
  String? selectedSiteId,
  VoidCallback? onClearFilter,
  bool showSiteFilter = true,
}) async {
  final l10n = context.localizations;
  final assetRepository = RepositoryProvider.of<AssetRepository>(context);
  final companyRepository = RepositoryProvider.of<CompanyRepository>(context);

  int? tempStatus = selectedStatus;
  String? tempCategoryId = selectedCategoryId;
  int? tempCondition = selectedCondition;
  String? tempSiteId = selectedSiteId;

  List<AssetCategoryModel> categories = [];
  List<SiteData> sites = [];
  try {
    categories = await assetRepository.getActiveAssetCategories();
  } catch (error) {
    if (context.mounted) {
      showErrorMessage(context: context, content: assetPickerErrorMessage(error, l10n));
    }
  }
  try {
    sites = showSiteFilter
        ? await companyRepository.getSiteList(page: 1, limit: 200, isActive: ActiveStatus.active.value)
        : [];
  } catch (_) {}

  if (!context.mounted) return null;

  return showModalBottomSheet<Map<String, dynamic>?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: '${l10n.assets} ${l10n.filter}',
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'status': tempStatus,
                'categoryId': tempCategoryId,
                'condition': tempCondition,
                'siteId': tempSiteId,
              });
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.assetAllStatuses,
                  child: CustomDropDown<int?>(
                    items: const [null, 1, 3, 4],
                    value: tempStatus,
                    itemModel: (val) => val == null
                        ? l10n.assetAllStatuses
                        : AssetAssignmentStatus.fromValue(val)?.getLocalizedValue() ?? l10n.assetAllStatuses,
                    onChanged: (value) => setState(() => tempStatus = value),
                    hintText: l10n.assetAllStatuses,
                  ),
                ),
                InputFieldDecoration(
                  labelText: l10n.assetAllCategories,
                  child: CustomDropDown<String?>(
                    items: [null, ...categories.map((item) => item.id)],
                    value: tempCategoryId,
                    itemModel: (val) {
                      if (val == null) return l10n.assetAllCategories;
                      return categories
                              .where((item) => item.id == val)
                              .map((item) => item.displayTitle)
                              .firstOrNull ??
                          l10n.assetAllCategories;
                    },
                    onChanged: (value) => setState(() => tempCategoryId = value),
                    hintText: l10n.assetAllCategories,
                    enableSearch: true,
                  ),
                ),
                InputFieldDecoration(
                  labelText: l10n.assetAllConditions,
                  child: CustomDropDown<int?>(
                    items: const [null, 1, 2, 3, 4],
                    value: tempCondition,
                    itemModel: (val) => val == null
                        ? l10n.assetAllConditions
                        : AssetCondition.fromValue(val)?.getLocalizedValue() ?? l10n.assetAllConditions,
                    onChanged: (value) => setState(() => tempCondition = value),
                    hintText: l10n.assetAllConditions,
                  ),
                ),
                if (showSiteFilter)
                  InputFieldDecoration(
                    labelText: l10n.site,
                    child: CustomDropDown<String?>(
                      items: [null, ...sites.map((item) => item.id)],
                      value: tempSiteId,
                      itemModel: (val) {
                        if (val == null) return l10n.all;
                        return sites.where((item) => item.id == val).map((item) => item.name ?? '-').firstOrNull ??
                            l10n.all;
                      },
                      onChanged: (value) => setState(() => tempSiteId = value),
                      hintText: l10n.all,
                      enableSearch: true,
                    ),
                  ),
              ],
            ),
          );
        },
      );
    },
  );
}
