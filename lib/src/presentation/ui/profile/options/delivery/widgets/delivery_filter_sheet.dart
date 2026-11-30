import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/delivery_support.dart';
import 'package:security_saas/src/utils/enum.dart';

class DeliveryFilterResult {
  const DeliveryFilterResult({
    this.status,
    this.deliveryTypeId,
    this.siteManagementId,
    this.fromDate,
    this.toDate,
  });

  final int? status;
  final String? deliveryTypeId;
  final String? siteManagementId;
  final String? fromDate;
  final String? toDate;
}

Future<DeliveryFilterResult?> showDeliveryFilterSheet({
  required BuildContext context,
  required int? selectedStatus,
  required String? selectedTypeId,
  required String? selectedSiteId,
  required String? fromDate,
  required String? toDate,
  required bool showSiteFilter,
  required bool isFilterApplied,
  required VoidCallback onClear,
}) async {
  final deliveryRepository = RepositoryProvider.of<DeliveryRepository>(context);
  final companyRepository = RepositoryProvider.of<CompanyRepository>(context);
  final languageCode = RepositoryProvider.of<CommonRepository>(context).getLanguageCode() ?? 'en';

  List<DeliveryTypeModel> types = [];
  List<SiteData> sites = [];
  try {
    types = await deliveryRepository.getActiveDeliveryTypes();
  } catch (_) {}
  if (showSiteFilter) {
    try {
      sites = await companyRepository.getSiteList(page: 1, limit: 500, isActive: ActiveStatus.active.value);
    } catch (_) {}
  }
  if (!context.mounted) return null;

  return showModalBottomSheet<DeliveryFilterResult>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (sheetContext) {
      return _DeliveryFilterSheet(
        selectedStatus: selectedStatus,
        selectedTypeId: selectedTypeId,
        selectedSiteId: selectedSiteId,
        fromDate: fromDate,
        toDate: toDate,
        showSiteFilter: showSiteFilter,
        isFilterApplied: isFilterApplied,
        onClear: onClear,
        types: types,
        sites: sites,
        languageCode: languageCode,
      );
    },
  );
}

class _DeliveryFilterSheet extends StatefulWidget {
  const _DeliveryFilterSheet({
    required this.selectedStatus,
    required this.selectedTypeId,
    required this.selectedSiteId,
    required this.fromDate,
    required this.toDate,
    required this.showSiteFilter,
    required this.isFilterApplied,
    required this.onClear,
    required this.types,
    required this.sites,
    required this.languageCode,
  });

  final int? selectedStatus;
  final String? selectedTypeId;
  final String? selectedSiteId;
  final String? fromDate;
  final String? toDate;
  final bool showSiteFilter;
  final bool isFilterApplied;
  final VoidCallback onClear;
  final List<DeliveryTypeModel> types;
  final List<SiteData> sites;
  final String languageCode;

  @override
  State<_DeliveryFilterSheet> createState() => _DeliveryFilterSheetState();
}

class _DeliveryFilterSheetState extends State<_DeliveryFilterSheet> {
  late int? _status;
  late String? _typeId;
  late String? _siteId;
  late final TextEditingController _fromController;
  late final TextEditingController _toController;

  @override
  void initState() {
    super.initState();
    _status = widget.selectedStatus;
    _typeId = widget.selectedTypeId;
    _siteId = widget.selectedSiteId;
    _fromController = TextEditingController(text: CommonDateFilterField.toDisplayDate(widget.fromDate));
    _toController = TextEditingController(text: CommonDateFilterField.toDisplayDate(widget.toDate));
  }

  @override
  void dispose() {
    _fromController.dispose();
    _toController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final now = DateTime.now();
    return CommonFilterBottomSheet(
      title: l10n.filter,
      subtitle: l10n.deliveryTitle,
      onClear: widget.isFilterApplied
          ? () {
              widget.onClear();
              context.pop();
            }
          : null,
      onApply: () => context.pop(
        DeliveryFilterResult(
          status: _status,
          deliveryTypeId: _typeId,
          siteManagementId: widget.showSiteFilter ? _siteId : null,
          fromDate: CommonDateFilterField.toApiDate(_fromController.text),
          toDate: CommonDateFilterField.toApiDate(_toController.text),
        ),
      ),
      child: Column(
        spacing: Spacing.medium,
        mainAxisSize: MainAxisSize.min,
        children: [
          if (widget.showSiteFilter)
            InputFieldDecoration(
              labelText: l10n.deliverySite,
              child: CustomDropDown<String?>(
                items: [null, ...widget.sites.map((site) => site.id)],
                value: _siteId,
                hintText: l10n.deliveryAllSites,
                enableSearch: true,
                itemModel: (value) {
                  if (value == null || value.isEmpty) return l10n.deliveryAllSites;
                  return widget.sites.where((site) => site.id == value).map((site) => site.name ?? '').firstOrNull ??
                      l10n.deliveryAllSites;
                },
                onChanged: (value) => setState(() => _siteId = value),
              ),
            ),
          InputFieldDecoration(
            labelText: l10n.deliveryKind,
            child: CustomDropDown<String?>(
              items: [null, ...widget.types.map((type) => type.id)],
              value: _typeId,
              hintText: l10n.deliveryAllTypes,
              enableSearch: true,
              itemModel: (value) {
                if (value == null || value.isEmpty) return l10n.deliveryAllTypes;
                return widget.types
                        .where((type) => type.id == value)
                        .map((type) => type.titleFor(widget.languageCode))
                        .firstOrNull ??
                    l10n.deliveryAllTypes;
              },
              onChanged: (value) => setState(() => _typeId = value),
            ),
          ),
          InputFieldDecoration(
            labelText: l10n.deliveryStatus,
            child: CustomDropDown<int?>(
              items: [null, ...DeliveryStatus.values.map((item) => item.value)],
              value: _status,
              hintText: l10n.deliveryAllStatuses,
              itemModel: (value) => value == null ? l10n.deliveryAllStatuses : deliveryStatusLabel(l10n, value),
              onChanged: (value) => setState(() => _status = value),
            ),
          ),
          CommonDateRangeRow(
            fromDateController: _fromController,
            toDateController: _toController,
            firstDate: DateTime(now.year - 5),
            lastDate: DateTime(now.year + 2),
          ),
        ],
      ),
    );
  }
}
