import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:pretty_qr_code/pretty_qr_code.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/environment/environment.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/visitor_model.dart' as vm;
import 'package:security_saas/src/data/model/visitor_scan_history_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/guard.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/enum.dart';

/// Detail screen for a single visitor.
class VisitorDetailView extends StatefulWidget {
  final vm.VisitorData data;

  const VisitorDetailView({super.key, required this.data});

  @override
  State<VisitorDetailView> createState() => _VisitorDetailViewState();
}

class _VisitorDetailViewState extends State<VisitorDetailView> {
  Future<List<VisitorScanHistoryData>>? _scanHistoryFuture;
  bool _historyFetched = false;
  vm.VisitorData? _visitorData;

  @override
  void initState() {
    super.initState();
    _visitorData = widget.data;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Safe to use context here — called after initState when providers are available
    if (!_historyFetched) {
      _historyFetched = true;
      _scanHistoryFuture = _fetchScanHistory();
      _loadPopulatedData();
    }
  }

  Future<List<VisitorScanHistoryData>> _fetchScanHistory() async {
    try {
      final repo = RepositoryProvider.of<GuardRepository>(context);
      return await repo.getVisitorScanHistory(visitorId: widget.data.id);
    } catch (e) {
      return [];
    }
  }

  Future<void> _loadPopulatedData() async {
    try {
      final repo = RepositoryProvider.of<GuardRepository>(context);
      final populated = await repo.getVisitorFromScanHistory(visitorId: widget.data.id);
      if (populated != null && mounted) {
        setState(() {
          final mergedCivilIdImages = (populated.civilIdImages != null && populated.civilIdImages!.isNotEmpty)
              ? populated.civilIdImages
              : widget.data.civilIdImages;
          final mergedPassportImages = (populated.passportImages != null && populated.passportImages!.isNotEmpty)
              ? populated.passportImages
              : widget.data.passportImages;
          final mergedDocImageUrl = (populated.documentImageUrl != null && populated.documentImageUrl!.isNotEmpty)
              ? populated.documentImageUrl
              : widget.data.documentImageUrl;

          _visitorData = populated.copyWith(
            civilIdImages: mergedCivilIdImages,
            passportImages: mergedPassportImages,
            documentImage: mergedDocImageUrl,
          );
        });
      }
    } catch (e) {
      // Ignore
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final data = _visitorData ?? widget.data;
    final purpose = VisitOfPurpose.values.firstWhereOrNull((e) => e.type == data.purpose)?.value ?? '';

    final isCheckedIn = data.checkOut == null;

    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final showEdit = userType == UserType.guard;

    return Scaffold(
      appBar: CustomAppBar(
        title: l10n.visitorEntryTitle,
        action: [
          if (showEdit)
            IconButton(
              tooltip: l10n.edit,
              icon: const Icon(Icons.edit_rounded),
              onPressed: () async {
                final result = await context.push(
                  '${context.currentPath}/visitor-entry',
                  extra: AddVisitorArgs(
                    moduleType: VisitorType.edit.value,
                    visitorId: data.id,
                    name: data.name,
                    mobile: data.mobile,
                    email: data.email,
                    checkIn: data.checkIn,
                    checkOut: data.checkOut,
                    purpose: data.purpose,
                    reason: data.reason,
                    notes: data.notes,
                    vehicleNo: data.vehicleNo,
                    civilId: data.civilId,
                    passportNumber: data.passportNumber,
                    civilIdImages: data.civilIdImages,
                    passportImages: data.passportImages,
                    documentImage: data.documentImageUrl != null && data.documentImageUrl!.isNotEmpty
                        ? VisitorFileData(
                            fileUrl: data.documentImageUrl!,
                            fileType: 'image/jpeg',
                            fileSize: 0,
                          )
                        : null,
                    hasVehicle: data.vehicles?.isNotEmpty ?? false,
                    existingVehicles: data.vehicles
                            ?.map((v) => ExistingVehicleArg(
                                  id: v.id ?? '',
                                  vehicleNo: v.vehicleNo ?? '',
                                  vehicleImageUrl: v.vehicleImageUrl,
                                ))
                            .toList() ??
                        const [],
                  ),
                );
                if (result == true && context.mounted) {
                  context.pop(true);
                }
              },
            ),
        ],
      ),
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            top: false,
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.medium,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // ── Visitor info card ──────────────────────────────────
                      CommonCard(
                        child: Padding(
                          padding: PaddingValue.medium,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // ── Header: avatar + name + status badge ────────
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  Container(
                                    width: 48,
                                    height: 48,
                                    decoration: BoxDecoration(
                                      color: colorScheme.primary.withValues(alpha: 0.12),
                                      shape: BoxShape.circle,
                                    ),
                                    child: Center(
                                      child: Icon(Icons.person_rounded, size: 24, color: colorScheme.primary),
                                    ),
                                  ),
                                  const Gap(Spacing.normal),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          data.name ?? '',
                                          style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold),
                                        ),
                                        if (!data.mobile.isNullOrEmpty) ...[
                                          Text(
                                            data.mobile!,
                                            style: context.textTheme.bodySmall?.copyWith(
                                              color: colorScheme.onSurfaceVariant,
                                            ),
                                          ),
                                          if (!data.email.isNullOrEmpty) ...[
                                            const Gap(2),
                                            Text(
                                              data.email!,
                                              style: context.textTheme.bodySmall?.copyWith(
                                                color: colorScheme.onSurfaceVariant,
                                              ),
                                            ),
                                          ],
                                        ] else if (!data.email.isNullOrEmpty)
                                          Text(
                                            data.email!,
                                            style: context.textTheme.bodySmall?.copyWith(
                                              color: colorScheme.onSurfaceVariant,
                                            ),
                                          ),
                                      ],
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: Spacing.normal,
                                      vertical: Spacing.xSmall,
                                    ),
                                    decoration: BoxDecoration(
                                      color: isCheckedIn
                                          ? const Color(0xFFE2FBE7)
                                          : const Color(0xFFF2F4F7),
                                      borderRadius: ShapeBorderRadius.small,
                                    ),
                                    child: Text(
                                      isCheckedIn ? l10n.checkin.toUpperCase() : l10n.checkout.toUpperCase(),
                                      style: context.textTheme.labelSmall?.copyWith(
                                        color: isCheckedIn
                                            ? const Color(0xFF0F973D)
                                            : const Color(0xFF475467),
                                        fontWeight: FontWeight.bold,
                                        letterSpacing: 0.5,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const Gap(Spacing.normal),
                              const CommonDivider(paddingSize: Spacing.none),
                              const Gap(Spacing.normal),

                              // ── Info rows ────────────────────────────────────
                              if (!data.visitorPassId.isNullOrEmpty)
                                _DetailRow(
                                  icon: Icons.qr_code_rounded,
                                  label: l10n.passIdLabel,
                                  value: data.visitorPassId!,
                                ),
                              _DetailRow(
                                icon: Icons.login_rounded,
                                label: l10n.checkin,
                                value: data.checkIn
                                        ?.toCompanyTimeZone(timezone)
                                        .dateFormat('yyyy-MM-dd hh:mm a') ??
                                    '-',
                              ),
                              if (data.checkOut != null)
                                _DetailRow(
                                  icon: Icons.logout_rounded,
                                  label: l10n.checkout,
                                  value: data.checkOut!
                                      .toCompanyTimeZone(timezone)
                                      .dateFormat('yyyy-MM-dd hh:mm a'),
                                ),
                              _DetailRow(
                                icon: Icons.category_outlined,
                                label: l10n.purpose,
                                value: purpose.isEmpty ? '-' : purpose,
                              ),
                              if (!data.reason.isNullOrEmpty)
                                _DetailRow(
                                  icon: Icons.info_outline_rounded,
                                  label: l10n.reason,
                                  value: data.reason!,
                                ),
                              if (!data.email.isNullOrEmpty)
                                _DetailRow(
                                  icon: Icons.email_outlined,
                                  label: l10n.email,
                                  value: data.email!,
                                ),
                              if (!data.vehicleNo.isNullOrEmpty)
                                _DetailRow(
                                  icon: Icons.directions_car_rounded,
                                  label: l10n.vehicleNo,
                                  value: data.vehicleNo!,
                                ),
                              if (!data.civilId.isNullOrEmpty)
                                _DetailRow(
                                  icon: Icons.badge_outlined,
                                  label: l10n.civilId,
                                  value: data.civilId!,
                                ),
                              if (!data.passportNumber.isNullOrEmpty)
                                _DetailRow(
                                  icon: Icons.book_outlined,
                                  label: l10n.passport,
                                  value: data.passportNumber!,
                                ),
                              if (!data.notes.isNullOrEmpty) ...[

                                _DetailRowExpanded(
                                  icon: Icons.notes_rounded,
                                  label: l10n.notes,
                                  child: ReadMoreText(
                                    data.notes ?? '',
                                    trimLines: 3,
                                    trimMode: TrimMode.line,
                                    trimCollapsedText: l10n.readMore,
                                    trimExpandedText: l10n.readLess,
                                    style: context.textTheme.bodyMedium,
                                    moreStyle: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                    lessStyle: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                      const Gap(Spacing.medium),

                      // ── Duty Info (Guard & Site) ──────────────────────────
                      _GuardAndSiteSection(guard: data.guard, site: data.site),
                      const Gap(Spacing.medium),

                      // ── Uploaded Civil ID / Passport Documents ─────────────
                      if (data.civilIdImages != null && data.civilIdImages!.isNotEmpty) ...[
                        _DocumentSection(
                          title: '${l10n.civilIdLabel} ${l10n.documentImageLabel}',
                          images: data.civilIdImages!,
                        ),
                        const Gap(Spacing.medium),
                      ] else if (data.passportImages.isNullOrEmpty && !data.documentImageUrl.isNullOrEmpty) ...[
                        _DocumentSection(
                          title: l10n.uploadedDocument,
                          images: [
                            VisitorFileData(
                              fileUrl: data.documentImageUrl!,
                              fileType: 'image/jpeg',
                              fileSize: 0,
                            ),
                          ],
                        ),
                        const Gap(Spacing.medium),
                      ],

                      if (data.passportImages != null && data.passportImages!.isNotEmpty) ...[
                        _DocumentSection(
                          title: '${l10n.passportNumber} ${l10n.documentImageLabel}',
                          images: data.passportImages!,
                        ),
                        const Gap(Spacing.medium),
                      ],

                      // ── Vehicles ───────────────────────────────────────────
                      if (data.vehicles != null && data.vehicles!.isNotEmpty) ...[
                        _VehiclesSection(vehicles: data.vehicles!),
                        const Gap(Spacing.medium),
                      ],

                      // ── Visitor Pass QR ────────────────────────────────────
                      _QrSection(
                        visitorId:
                            'https://maham.elaunchinfotech.in/en/visitor-pass/${data.visitorPassId.isNullOrEmpty ? data.id : data.visitorPassId!}',
                      ),
                      const Gap(Spacing.medium),

                      // ── Scan History ───────────────────────────────────────
                      _ScanHistorySection(scanHistoryFuture: _scanHistoryFuture, timezone: timezone),
                      const Gap(Spacing.large),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ─── Detail Row ────────────────────────────────────────────────────────────────

class _DetailRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  const _DetailRow({required this.icon, required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.small),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.small,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(icon, size: 16, color: context.colorScheme.onPrimaryContainer),
          ),
          SizedBox(
            width: 120,
            child: Text(
              '$label: ',
              style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onPrimaryContainer),
            ),
          ),
          Expanded(
            child: Text(value, style: context.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
          ),
        ],
      ),
    );
  }
}

// ─── Detail Row (expanded content) ───────────────────────────────────────────

class _DetailRowExpanded extends StatelessWidget {
  final IconData icon;
  final String label;
  final Widget child;
  const _DetailRowExpanded({required this.icon, required this.label, required this.child});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Spacing.small),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.small,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Icon(icon, size: 16, color: context.colorScheme.onPrimaryContainer),
          ),
          Flexible(
            child: Text(
              '$label: ',
              style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onPrimaryContainer),
            ),
          ),
          Expanded(flex: 2, child: child),
        ],
      ),
    );
  }
}

// ─── QR Section ────────────────────────────────────────────────────────────────

class _QrSection extends StatefulWidget {
  final String visitorId;
  const _QrSection({required this.visitorId});

  @override
  State<_QrSection> createState() => _QrSectionState();
}

class _QrSectionState extends State<_QrSection> {
  bool _showQr = false;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final l10n = context.localizations;
    return Stack(
      children: [
        CommonCard(
          child: Padding(
            padding: PaddingValue.medium,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  spacing: Spacing.normal,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: colorScheme.primary.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(Icons.qr_code_2_rounded, color: colorScheme.onPrimaryContainer, size: 24),
                    ),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            l10n.visitorPassQrTitle,
                            style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                          ),
                          Text(
                            l10n.tapToShowHideQr,
                            style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                          ),
                        ],
                      ),
                    ),
                    AnimatedRotation(
                      turns: _showQr ? 0.5 : 0,
                      duration: const Duration(milliseconds: 300),
                      child: Icon(Icons.expand_more_rounded, color: colorScheme.onPrimaryContainer),
                    ),
                  ],
                ),
                AnimatedCrossFade(
                  firstChild: const SizedBox.shrink(),
                  secondChild: Padding(
                    padding: const EdgeInsets.only(top: Spacing.medium),
                    child: Column(
                      children: [
                        const CommonDivider(paddingSize: Spacing.none),
                        const Gap(Spacing.medium),
                        Center(
                          child: SizedBox(
                            width: 220,
                            height: 220,
                            child: PrettyQrView(
                              qrImage: QrImage(
                                QrCode.fromData(data: widget.visitorId, errorCorrectLevel: QrErrorCorrectLevel.H),
                              ),
                              decoration: PrettyQrDecoration(shape: PrettyQrSmoothSymbol(color: colorScheme.onSurface)),
                            ),
                          ),
                        ),
                        const Gap(Spacing.normal),
                        Text(
                          l10n.visitorPassQrScanDesc,
                          textAlign: TextAlign.center,
                          style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                        ),
                      ],
                    ),
                  ),
                  crossFadeState: _showQr ? CrossFadeState.showSecond : CrossFadeState.showFirst,
                  duration: const Duration(milliseconds: 350),
                ),
              ],
            ),
          ),
        ),
        Positioned.fill(
          child: Material(
            color: Colors.transparent,
            child: InkWell(borderRadius: ShapeBorderRadius.medium, onTap: () => setState(() => _showQr = !_showQr)),
          ),
        ),
      ],
    );
  }
}

// ─── Scan History Section ─────────────────────────────────────────────────────

class _ScanHistorySection extends StatelessWidget {
  final Future<List<VisitorScanHistoryData>>? scanHistoryFuture;
  final String timezone;
  const _ScanHistorySection({required this.scanHistoryFuture, required this.timezone});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final l10n = context.localizations;
    if (scanHistoryFuture == null) return const SizedBox.shrink();

    return FutureBuilder<List<VisitorScanHistoryData>>(
      future: scanHistoryFuture,
      builder: (context, snapshot) {
        final isLoading = snapshot.connectionState == ConnectionState.waiting;
        final history = snapshot.data ?? [];
        final hasHistory = history.isNotEmpty;

        return CommonCard(
          child: Padding(
            padding: PaddingValue.medium,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // ── Section header ─────────────────────────────────────────
                Row(
                  spacing: Spacing.small,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: colorScheme.primary.withValues(alpha: 0.12),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(Icons.history_rounded, size: 20, color: colorScheme.onPrimaryContainer),
                    ),
                    Expanded(
                      child: Text(
                        context.localizations.scanHistoryTitle,
                        style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                      ),
                    ),
                    if (isLoading)
                      SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(strokeWidth: 2, color: colorScheme.primary),
                      )
                    else if (hasHistory)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: colorScheme.primary.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          '${history.length}',
                          style: context.textTheme.labelSmall?.copyWith(
                            color: colorScheme.onPrimaryContainer,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                  ],
                ),

                const Gap(Spacing.medium),
                const CommonDivider(paddingSize: Spacing.none),
                const Gap(Spacing.small),

                // ── Content ────────────────────────────────────────────────
                if (isLoading)
                  Column(
                    children: List.generate(
                      3,
                      (i) => Padding(
                        padding: EdgeInsets.only(top: Spacing.small, bottom: i < 2 ? Spacing.small : 0),
                        child: _ScanHistoryShimmerItem(),
                      ),
                    ),
                  )
                else if (!hasHistory)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: Spacing.small),
                    child: Row(
                      spacing: Spacing.normal,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(Spacing.small),
                          decoration: BoxDecoration(color: colorScheme.surfaceContainerHighest, shape: BoxShape.circle),
                          child: Icon(Icons.history_toggle_off_rounded, size: 24, color: colorScheme.onPrimaryContainer),
                        ),
                        Text(
                          context.localizations.noScanHistoryAvailable,
                          style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                        ),
                      ],
                    ),
                  )
                else
                  ListView.separated(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    itemCount: history.length,
                    separatorBuilder: (_, _) => const CommonDivider(paddingSize: Spacing.none),
                    itemBuilder: (context, index) {
                      final item = history[index];
                      final scanDate = item.scanTime != null
                          ? item.scanTime!.toCompanyTimeZone(timezone).dateFormat('dd MMM yyyy')
                          : '-';
                      final scanTime = item.scanTime != null
                          ? item.scanTime!.toCompanyTimeZone(timezone).dateFormat('hh:mm a')
                          : '-';

                      return _ScanHistoryItem(
                        index: index + 1,
                        location: item.location ?? l10n.unknownLocation,
                        scanDate: scanDate,
                        scanTime: scanTime,
                        scannedByName: item.scannedBy?.name,
                      );
                    },
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}

// ─── Individual Scan History Item (expandable) ────────────────────────────────

class _ScanHistoryItem extends StatefulWidget {
  final int index;
  final String location;
  final String scanDate;
  final String scanTime;
  final String? scannedByName;

  const _ScanHistoryItem({
    required this.index,
    required this.location,
    required this.scanDate,
    required this.scanTime,
    this.scannedByName,
  });

  @override
  State<_ScanHistoryItem> createState() => _ScanHistoryItemState();
}

class _ScanHistoryItemState extends State<_ScanHistoryItem> {
  bool _isExpanded = false;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Stack(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: Spacing.small),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ── Collapsed header ───────────────────────────────────────────
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                spacing: Spacing.normal,
                children: [
                  // Numbered badge
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: colorScheme.primary.withValues(alpha: 0.12),
                      shape: BoxShape.circle,
                    ),
                    child: Center(
                      child: Text(
                        '${widget.index}',
                        style: context.textTheme.labelMedium?.copyWith(
                          color: colorScheme.onPrimaryContainer,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  ),
                  // Location + date summary
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          spacing: 4,
                          children: [
                            Icon(Icons.location_on_rounded, size: 14, color: colorScheme.onPrimaryContainer),
                            Expanded(
                              child: Text(
                                widget.location,
                                style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                        const Gap(2),
                        Row(
                          spacing: 4,
                          children: [
                            Icon(Icons.access_time_rounded, size: 12, color: colorScheme.onPrimaryContainer),
                            Text(
                              '${widget.scanDate}  ${widget.scanTime}',
                              style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  // Expand arrow
                  AnimatedRotation(
                    turns: _isExpanded ? 0.5 : 0,
                    duration: const Duration(milliseconds: 250),
                    child: Icon(Icons.expand_more_rounded, size: 20, color: colorScheme.onPrimaryContainer),
                  ),
                ],
              ),

              // ── Expanded detail ────────────────────────────────────────────
              AnimatedCrossFade(
                firstChild: const SizedBox.shrink(),
                secondChild: Padding(
                  padding: const EdgeInsets.only(top: Spacing.small, left: 32 + Spacing.normal),
                  child: widget.scannedByName != null && widget.scannedByName!.isNotEmpty
                      ? Row(
                          spacing: 4,
                          children: [
                            Icon(Icons.person_outline_rounded, size: 13, color: colorScheme.onPrimaryContainer),
                            Expanded(
                              child: Text(
                                context.localizations.scannedBy(widget.scannedByName!),
                                style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        )
                      : const SizedBox.shrink(),
                ),
                crossFadeState: _isExpanded ? CrossFadeState.showSecond : CrossFadeState.showFirst,
                duration: const Duration(milliseconds: 250),
              ),
            ],
          ),
        ),

        // Tap overlay
        Positioned.fill(
          child: Material(
            color: Colors.transparent,
            child: InkWell(onTap: () => setState(() => _isExpanded = !_isExpanded)),
          ),
        ),
      ],
    );
  }
}

// ─── Shimmer Placeholder ──────────────────────────────────────────────────────

  class _ScanHistoryShimmerItem extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final base = context.colorScheme.surfaceContainerHighest;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: Spacing.normal,
      children: [
        Container(
          width: 32,
          height: 32,
          decoration: BoxDecoration(color: base, shape: BoxShape.circle),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                height: 13,
                width: double.infinity,
                decoration: BoxDecoration(color: base, borderRadius: BorderRadius.circular(4)),
              ),
              const Gap(6),
              Container(
                height: 11,
                width: 160,
                decoration: BoxDecoration(color: base, borderRadius: BorderRadius.circular(4)),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _DocumentSection extends StatelessWidget {
  final String title;
  final List<VisitorFileData> images;
  const _DocumentSection({required this.title, required this.images});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    if (images.isEmpty) return const SizedBox.shrink();

    if (images.length == 1) {
      final fileUrl = images.first.fileUrl;
      final cleanFileUrl = fileUrl.startsWith('/') ? fileUrl.substring(1) : fileUrl;
      final fullUrl = cleanFileUrl.startsWith('http')
          ? cleanFileUrl
          : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${cleanFileUrl.startsWith('document') ? cleanFileUrl : 'document/$cleanFileUrl'}';

      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.only(left: Spacing.small, bottom: Spacing.small),
            child: Text(
              title,
              style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
            ),
          ),
          CommonCard(
            child: ClipRRect(
              borderRadius: ShapeBorderRadius.medium,
              child: NetworkImageBuilder(
                imageUrl: fullUrl,
                height: 180,
                width: double.infinity,
                fit: BoxFit.cover,
                onPressed: () => context.push('${GoRouterState.of(context).uri.path}/document-view', extra: fullUrl),
                placeholderBuilder: (context) => Container(
                  height: 180,
                  color: colorScheme.surfaceContainerHighest,
                  child: Center(
                    child: Icon(
                      Icons.image_outlined,
                      size: 36,
                      color: colorScheme.onSurfaceVariant.withValues(alpha: 0.5),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: Spacing.small, bottom: Spacing.small),
          child: Text(
            title,
            style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
          ),
        ),
        SizedBox(
          height: 150,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: images.length,
            separatorBuilder: (context, index) => const Gap(Spacing.normal),
            itemBuilder: (context, index) {
              final img = images[index];
              final fileUrl = img.fileUrl;
              final cleanFileUrl = fileUrl.startsWith('/') ? fileUrl.substring(1) : fileUrl;
              final fullUrl = cleanFileUrl.startsWith('http')
                  ? cleanFileUrl
                  : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${cleanFileUrl.startsWith('document') ? cleanFileUrl : 'document/$cleanFileUrl'}';

              return AspectRatio(
                aspectRatio: 4 / 3,
                child: CommonCard(
                  child: ClipRRect(
                    borderRadius: ShapeBorderRadius.medium,
                    child: NetworkImageBuilder(
                      imageUrl: fullUrl,
                      fit: BoxFit.cover,
                      onPressed: () => context.push('${GoRouterState.of(context).uri.path}/document-view', extra: fullUrl),
                      placeholderBuilder: (context) => Container(
                        color: colorScheme.surfaceContainerHighest,
                        child: Center(
                          child: Icon(
                            Icons.image_outlined,
                            size: 32,
                            color: colorScheme.onSurfaceVariant.withValues(alpha: 0.5),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}

// ─── Vehicles Section ─────────────────────────────────────────────────────────

class _VehiclesSection extends StatelessWidget {
  final List<vm.VisitorVehicle> vehicles;
  const _VehiclesSection({required this.vehicles});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final l10n = context.localizations;
    if (vehicles.isEmpty) return const SizedBox.shrink();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: Spacing.small, bottom: Spacing.small),
          child: Text(l10n.vehiclesLabel, style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
        ),
        CommonCard(
          child: Padding(
            padding: PaddingValue.medium,
            child: ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: vehicles.length,
              separatorBuilder: (context, index) => const Column(
                children: [
                  Gap(Spacing.medium),
                  CommonDivider(paddingSize: Spacing.none),
                  Gap(Spacing.medium),
                ],
              ),
              itemBuilder: (context, index) {
                final vehicle = vehicles[index];
                final vehicleNo = vehicle.vehicleNo ?? '-';
                final rawUrl = vehicle.vehicleImageUrl ?? '';
                final cleanUrl = rawUrl.startsWith('/') ? rawUrl.substring(1) : rawUrl;
                final fullUrl = cleanUrl.isEmpty
                    ? ''
                    : cleanUrl.startsWith('http')
                        ? cleanUrl
                        : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${cleanUrl.startsWith('document') ? cleanUrl : 'document/$cleanUrl'}';

                return Row(
                  spacing: Spacing.normal,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: colorScheme.primary.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(Icons.directions_car_filled_rounded, color: colorScheme.onPrimaryContainer, size: 20),
                    ),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            context.localizations.plateNumber,
                            style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                          ),
                          Text(vehicleNo, style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                        ],
                      ),
                    ),
                    if (fullUrl.isNotEmpty)
                      NetworkImageBuilder(
                        width: 48,
                        height: 48,
                        borderRadius: ShapeBorderRadius.small,
                        imageUrl: fullUrl,
                        fit: BoxFit.cover,
                        onPressed: () =>
                            context.push('${GoRouterState.of(context).uri.path}/document-view', extra: fullUrl),
                        placeholderBuilder: (context) => Icon(
                          Icons.image_not_supported_rounded,
                          size: 20,
                          color: colorScheme.onSurfaceVariant.withValues(alpha: 0.5),
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
        ),
      ],
    );
  }
}

// ─── Guard & Site Section ───────────────────────────────────────────────────

class _GuardAndSiteSection extends StatelessWidget {
  final vm.Guard? guard;
  final vm.Guard? site;

  const _GuardAndSiteSection({this.guard, this.site});

  @override
  Widget build(BuildContext context) {
    if (guard == null && site == null) return const SizedBox.shrink();
    final l10n = context.localizations;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: Spacing.small, bottom: Spacing.small),
          child: Text(
            l10n.dutyInformation,
            style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
          ),
        ),
        CommonCard(
          child: Padding(
            padding: PaddingValue.medium,
            child: Column(
              children: [
                if (site != null) ...[
                  _DutyRowItem(
                    title: context.localizations.site,
                    name: site!.name ?? '-',
                    email: site!.email,
                    mobile: site!.mobile,
                    imagePath: site!.profileImage,
                    icon: Icons.storefront_rounded,
                  ),
                  if (guard != null) ...[
                    const Gap(Spacing.medium),
                    const CommonDivider(paddingSize: Spacing.none),
                    const Gap(Spacing.medium),
                  ],
                ],
                if (guard != null) ...[
                  _DutyRowItem(
                    title: context.localizations.employee,
                    name: guard!.name ?? '-',
                    email: guard!.email,
                    mobile: guard!.mobile,
                    imagePath: guard!.profileImage,
                    icon: Icons.security_rounded,
                  ),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _DutyRowItem extends StatelessWidget {
  final String title;
  final String name;
  final String? email;
  final String? mobile;
  final String? imagePath;
  final IconData icon;

  const _DutyRowItem({
    required this.title,
    required this.name,
    this.email,
    this.mobile,
    this.imagePath,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final String fallbackUrl;
    if (imagePath != null && imagePath!.isNotEmpty) {
      final cleanUrl = imagePath!.startsWith('/') ? imagePath!.substring(1) : imagePath!;
      fallbackUrl = cleanUrl.startsWith('http')
          ? cleanUrl
          : '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$cleanUrl';
    } else {
      fallbackUrl = '';
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: Spacing.normal,
      children: [
        if (fallbackUrl.isNotEmpty)
          NetworkImageBuilder.circle(
            imageUrl: fallbackUrl,
            size: 40,
            fit: BoxFit.cover,
            placeholderBuilder: (context) => Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: colorScheme.primary.withValues(alpha: 0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: colorScheme.onPrimaryContainer, size: 20),
            ),
          )
        else
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: colorScheme.primary.withValues(alpha: 0.1),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, color: colorScheme.onPrimaryContainer, size: 20),
          ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: context.textTheme.bodySmall?.copyWith(
                  color: colorScheme.onSurfaceVariant,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const Gap(2),
              Text(
                name,
                style: context.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              if (!mobile.isNullOrEmpty) ...[
                const Gap(2),
                Row(
                  spacing: 4,
                  children: [
                    Icon(Icons.phone_outlined, size: 12, color: colorScheme.onSurfaceVariant),
                    Text(
                      mobile!,
                      style: context.textTheme.bodySmall?.copyWith(
                        color: colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ],
              if (!email.isNullOrEmpty) ...[
                const Gap(2),
                Row(
                  spacing: 4,
                  children: [
                    Icon(Icons.email_outlined, size: 12, color: colorScheme.onSurfaceVariant),
                    Expanded(
                      child: Text(
                        email!,
                        style: context.textTheme.bodySmall?.copyWith(
                          color: colorScheme.onSurfaceVariant,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
