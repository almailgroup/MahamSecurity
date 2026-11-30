import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/widgets/peer_verification_helpers.dart';

Future<Map<String, dynamic>?> showPeerVerificationFilterDialog({
  required BuildContext context,
  int? selectedStatus,
  String? selectedSiteId,
  required List<SiteData> sites,
  required bool showSiteFilter,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  VoidCallback? onClearFilter,
}) {
  final l10n = context.localizations;
  final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
  final now = getTimezoneCurrentDate(timezone);
  const statusValues = <int?>[
    null,
    PeerVerificationStatusValue.pending,
    PeerVerificationStatusValue.verified,
    PeerVerificationStatusValue.failed,
    PeerVerificationStatusValue.closed,
  ];
  final siteValues = <String?>[null, ...sites.map((site) => site.id)];

  int? tempStatus = selectedStatus;
  String? tempSiteId = selectedSiteId;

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
            subtitle: l10n.peerVerification,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'status': tempStatus,
                'siteId': tempSiteId,
                'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
                'toDate': CommonDateFilterField.toApiDate(toDateController.text),
              });
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.status,
                  child: CustomDropDown<int?>(
                    items: statusValues,
                    value: tempStatus,
                    itemModel: (value) => value == null ? l10n.peerVerificationAllStatuses : peerVerificationStatusLabel(l10n, value),
                    onChanged: (value) => setState(() => tempStatus = value),
                    hintText: l10n.selectStatus,
                  ),
                ),
                if (showSiteFilter)
                  InputFieldDecoration(
                    labelText: l10n.siteName,
                    child: CustomDropDown<String?>(
                      items: siteValues,
                      value: tempSiteId,
                      enableSearch: true,
                      itemModel: (value) {
                        if (value == null) return l10n.peerVerificationAllSites;
                        return sites.firstWhere((site) => site.id == value, orElse: () => const SiteData(id: '')).name ??
                            value;
                      },
                      onChanged: (value) => setState(() => tempSiteId = value),
                      hintText: l10n.peerVerificationSelectSite,
                    ),
                  ),
                CommonDateRangeRow(
                  fromDateController: fromDateController,
                  toDateController: toDateController,
                  firstDate: DateTime(now.year - 2),
                  lastDate: now,
                ),
              ],
            ),
          );
        },
      );
    },
  );
}
