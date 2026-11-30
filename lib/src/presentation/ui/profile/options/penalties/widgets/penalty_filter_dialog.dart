import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_employee_picker_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/widgets/penalty_site_picker_screen.dart';
import 'package:security_saas/src/utils/enum.dart';

Future<Map<String, dynamic>?> showPenaltyFilterDialog({
  required BuildContext context,
  int? selectedStatus,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  VoidCallback? onClearFilter,
  bool showSiteFilters = false,
  bool showSiteSupervisorFilter = true,
  String? selectedSiteId,
  String? selectedSiteName,
  String? selectedSiteSupervisorId,
  String? selectedSiteSupervisorName,
}) async {
  final l10n = context.localizations;
  final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
  final now = getTimezoneCurrentDate(timezone);
  final statusValues = PenaltyStatusHelper.filterValues;

  int? tempStatus = selectedStatus;
  String? tempSiteId = selectedSiteId;
  String? tempSiteName = selectedSiteName;
  String? tempSupervisorId = showSiteSupervisorFilter ? selectedSiteSupervisorId : null;
  String? tempSupervisorName = showSiteSupervisorFilter ? selectedSiteSupervisorName : null;
  final siteController = TextEditingController(text: tempSiteName ?? '');
  final supervisorController = TextEditingController(text: tempSupervisorName ?? '');

  return showModalBottomSheet<Map<String, dynamic>?>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (dialogContext) {
        return StatefulBuilder(
          builder: (ctx, setState) {
            Future<void> pickSite() async {
              final result = await Navigator.of(ctx).push<SiteData>(
                MaterialPageRoute<SiteData>(
                  builder: (_) => PenaltySitePickerScreen(selectedSiteId: tempSiteId),
                ),
              );
              if (result == null || !ctx.mounted) return;
              final name = result.name?.trim().isNotEmpty == true ? result.name!.trim() : result.nameWithEmail;
              setState(() {
                if (result.id != tempSiteId) {
                  tempSupervisorId = null;
                  tempSupervisorName = null;
                  supervisorController.clear();
                }
                tempSiteId = result.id;
                tempSiteName = name;
                siteController.text = name;
              });
            }

            Future<void> pickSupervisor() async {
              final result = await Navigator.of(ctx).push<GuardResponseData>(
                MaterialPageRoute<GuardResponseData>(
                  builder: (_) => PenaltyEmployeePickerScreen(
                    assigneeUserType: UserType.siteSupervisor.value,
                    selectedGuardId: tempSupervisorId,
                    selectedGuardName: tempSupervisorName,
                    siteId: tempSiteId,
                  ),
                ),
              );
              if (result == null || !ctx.mounted) return;
              setState(() {
                tempSupervisorId = result.id;
                tempSupervisorName = result.name;
                supervisorController.text = result.name ?? '';
              });
            }

            return CommonFilterBottomSheet(
              title: l10n.filter,
              subtitle: '${l10n.penalties} ${l10n.filter}',
              onClear: onClearFilter != null
                  ? () {
                      onClearFilter();
                      ctx.pop();
                    }
                  : null,
              onApply: () {
                ctx.pop({
                  'status': tempStatus,
                  'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
                  'toDate': CommonDateFilterField.toApiDate(toDateController.text),
                  'siteId': showSiteFilters ? tempSiteId : null,
                  'siteName': showSiteFilters ? tempSiteName : null,
                  'siteSupervisorId': showSiteFilters && showSiteSupervisorFilter ? tempSupervisorId : null,
                  'siteSupervisorName': showSiteFilters && showSiteSupervisorFilter ? tempSupervisorName : null,
                });
              },
              child: Column(
                spacing: Spacing.medium,
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (showSiteFilters) ...[
                    InputFieldDecoration(
                      labelText: l10n.selectSiteManagement,
                      child: CommonTextField(
                        controller: siteController,
                        readOnly: true,
                        hintText: l10n.selectSiteManagement,
                        suffixIcon: tempSiteId == null
                            ? const Icon(Icons.arrow_drop_down)
                            : IconButton(
                                onPressed: () {
                                  setState(() {
                                    tempSiteId = null;
                                    tempSiteName = null;
                                    tempSupervisorId = null;
                                    tempSupervisorName = null;
                                    siteController.clear();
                                    supervisorController.clear();
                                  });
                                },
                                icon: const Icon(Icons.close),
                              ),
                        onTap: pickSite,
                      ),
                    ),
                    if (showSiteSupervisorFilter)
                      InputFieldDecoration(
                        labelText: l10n.selectSiteSupervisor,
                        child: CommonTextField(
                          controller: supervisorController,
                          readOnly: true,
                          hintText: l10n.selectSiteSupervisor,
                          suffixIcon: tempSupervisorId == null
                              ? const Icon(Icons.arrow_drop_down)
                              : IconButton(
                                  onPressed: () {
                                    setState(() {
                                      tempSupervisorId = null;
                                      tempSupervisorName = null;
                                      supervisorController.clear();
                                    });
                                  },
                                  icon: const Icon(Icons.close),
                                ),
                          onTap: pickSupervisor,
                        ),
                      ),
                  ],
                  InputFieldDecoration(
                    labelText: l10n.status,
                    child: CustomDropDown<int?>(
                      items: statusValues,
                      value: tempStatus,
                      itemModel: (val) => val == null ? l10n.all : PenaltyStatusHelper.label(val),
                      onChanged: (value) {
                        setState(() {
                          tempStatus = value;
                        });
                      },
                      hintText: l10n.selectStatus,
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
