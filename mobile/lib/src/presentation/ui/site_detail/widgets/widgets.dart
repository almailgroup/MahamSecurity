import 'dart:io';
import 'dart:ui' as ui;

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:open_file/open_file.dart';
import 'package:path_provider/path_provider.dart';
import 'package:pretty_qr_code/pretty_qr_code.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart' hide RequestProcessingException;
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:timezone/timezone.dart' as tz;

class SiteHeaderCard extends StatelessWidget {
  const SiteHeaderCard({super.key, required this.site});

  final SiteData site;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final l10n = context.localizations;
    final isActive = site.isActive == ActiveStatus.active.value;
    final hasMobile = !site.mobile.isNullOrEmpty;
    final hasEmail = !site.email.isNullOrEmpty;
    final hasAddress = !_displayAddress.isNullOrEmpty;

    return CommonCard(
      padding: PaddingValue.large,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                height: 52,
                width: 52,
                decoration: BoxDecoration(
                  color: colorScheme.surfaceContainerHighest,
                  borderRadius: ShapeBorderRadius.medium,
                  border: Border.all(color: colorScheme.outline.applyOpacity(0.15)),
                ),
                child: Center(
                  child: SvgImageFromAsset(
                    SvgIcons.icnSite,
                    height: 28,
                    width: 28,
                    color: colorScheme.onPrimaryContainer,
                  ),
                ),
              ),
              const Gap(Spacing.normal),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            site.name ?? '',
                            style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const Gap(Spacing.small),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: Spacing.small,
                            vertical: Spacing.xSmall,
                          ),
                          decoration: BoxDecoration(
                            color: isActive
                                ? StatusColor.of(context).success.applyOpacity(0.12)
                                : colorScheme.error.applyOpacity(0.12),
                            borderRadius: ShapeBorderRadius.small,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            spacing: 4,
                            children: [
                              Container(
                                height: 7,
                                width: 7,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: isActive
                                      ? StatusColor.of(context).success
                                      : colorScheme.error,
                                ),
                              ),
                              Text(
                                isActive
                                    ? ActiveStatus.active.getLocalizedValue()
                                    : ActiveStatus.inactive.getLocalizedValue(),
                                style: textTheme.labelSmall?.copyWith(
                                  color: isActive
                                      ? StatusColor.of(context).success
                                      : colorScheme.error,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          const Gap(Spacing.normal),
          const CommonDivider(paddingSize: Spacing.none),
          const Gap(Spacing.normal),
          if (hasMobile) ...[
            _InfoRow(
              icon: Icons.phone_outlined,
              text: site.mobile!,
              colorScheme: colorScheme,
              textTheme: textTheme,
            ),
            const Gap(Spacing.small),
          ],
          if (hasEmail) ...[
            _InfoRow(
              icon: Icons.email_outlined,
              text: site.email!,
              colorScheme: colorScheme,
              textTheme: textTheme,
            ),
            const Gap(Spacing.small),
          ],
          if (hasAddress) ...[
            _InfoRow(
              icon: Icons.location_on_outlined,
              text: _displayAddress!,
              colorScheme: colorScheme,
              textTheme: textTheme,
            ),
          ],
          if (!_allowedRadiusText.isNullOrEmpty) ...[
            if (hasAddress || hasEmail || hasMobile) const Gap(Spacing.small),
            _InfoRow(
              icon: Icons.radar_outlined,
              text: '${l10n.allowedRadiusLabel}: $_allowedRadiusText',
              colorScheme: colorScheme,
              textTheme: textTheme,
            ),
          ],
        ],
      ),
    );
  }

  String? get _displayAddress {
    final addr = site.address;
    if (addr == null) return null;
    if (!addr.fullAddress.isNullOrEmpty) return addr.fullAddress;
    if (!addr.displayAddress.isNullOrEmpty) return addr.displayAddress;
    final parts = [
      addr.street,
      addr.city,
      addr.state,
      addr.country,
      addr.zipCode,
    ].where((e) => !e.isNullOrEmpty).toList();
    return parts.isEmpty ? null : parts.join(', ');
  }

  String? get _allowedRadiusText {
    if (site.allowedRadius == null) return null;
    final radius = site.allowedRadius!;
    final formatted = radius % 1 == 0 ? radius.toInt().toString() : radius.toString();
    return '$formatted km';
  }
}

class SiteQrCodeCard extends StatefulWidget {
  const SiteQrCodeCard({
    super.key,
    required this.site,
    this.canRegenerate = true,
    this.siteTimezone,
  });

  final SiteData site;
  /// Whether the current user has permission to regenerate the QR code.
  final bool canRegenerate;
  /// IANA timezone name (e.g. "Asia/Calcutta") used to display the
  /// "Generated At" date in the site's local time rather than the device time.
  final String? siteTimezone;

  @override
  State<SiteQrCodeCard> createState() => _SiteQrCodeCardState();
}

class _SiteQrCodeCardState extends State<SiteQrCodeCard> {
  static final Map<String, ({String qrKey, DateTime generatedAt})> _siteQrCache = {};

  final GlobalKey _qrKeyBound = GlobalKey();
  late String _qrData;
  late DateTime _generatedAt;
  bool _isRegenerating = false;
  bool _isDownloading = false;
  bool _isLoadingQr = false;

  // Resolved once on first access — avoids repeated DI lookups
  LocalStorageService get _storage => DependencyHelper.instance<LocalStorageService>();

  UserType get _userType =>
      UserType.fromValue(_storage.userData?.userType) ?? UserType.company;

  @override
  void initState() {
    super.initState();
    _loadQrData();
    if (!_isScannableQrKey(widget.site.qrKey)) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _loadServerQr();
      });
    }
  }

  @override
  void didUpdateWidget(SiteQrCodeCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.site.id != widget.site.id || oldWidget.site.qrKey != widget.site.qrKey) {
      _loadQrData();
      if (!_isScannableQrKey(widget.site.qrKey)) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _loadServerQr();
        });
      }
    }
  }

  /// A check-in QR is `<base64url(siteId)>.<hmac>`. A raw site id is not scannable.
  bool _isScannableQrKey(String? key) {
    if (key == null || key.isEmpty) return false;
    final parts = key.split('.');
    return parts.length == 2 && parts[0].isNotEmpty && parts[1].isNotEmpty;
  }

  /// Formats [utcDate] in [tzName] (IANA, e.g. "Asia/Calcutta").
  static String _formatInTimezone(DateTime utcDate, String? tzName) {
    final fmt = DateFormat('dd MMM yyyy, hh:mm a', 'en_US');
    if (tzName != null && tzName.isNotEmpty) {
      try {
        final location = tz.getLocation(tzName);
        final tzDate = tz.TZDateTime.from(utcDate.toUtc(), location);
        return fmt.format(tzDate);
      } catch (_) {}
    }
    return fmt.format(utcDate.toLocal());
  }

  DateTime _fallbackGeneratedAt() =>
      widget.site.updatedAt ?? widget.site.createdAt ?? DateTime.now();

  void _applyQr(String siteId, String qrKey, DateTime generatedAt) {
    _qrData = qrKey;
    _generatedAt = generatedAt;
    if (!_isScannableQrKey(qrKey)) return;
    _siteQrCache[siteId] = (qrKey: qrKey, generatedAt: generatedAt);
    _storage.saveSiteQrData(siteId, qrKey, generatedAt.toIso8601String());
  }

  void _loadQrData() {
    final siteId = widget.site.id;
    final serverKey = widget.site.qrKey;

    // Only the key stored for this site can be scanned. A raw site id, or a
    // key kept on the device after it was rotated, is rejected at check-in.
    if (_isScannableQrKey(serverKey)) {
      _applyQr(siteId, serverKey!, _fallbackGeneratedAt());
      return;
    }

    _qrData = '';
    _generatedAt = _fallbackGeneratedAt();
  }

  Future<void> _loadServerQr() async {
    if (_isLoadingQr || _isScannableQrKey(widget.site.qrKey)) return;
    setState(() => _isLoadingQr = true);
    try {
      CompanyRepository companyRepository;
      try {
        companyRepository = RepositoryProvider.of<CompanyRepository>(context);
      } catch (_) {
        companyRepository = DependencyHelper.instance<CompanyRepository>();
      }
      final result = await companyRepository.getSiteQrCode(siteId: widget.site.id);
      if (!mounted) return;
      final newKey = result?.qrKey;
      if (!_isScannableQrKey(newKey)) {
        setState(() => _isLoadingQr = false);
        return;
      }
      final newDate = result?.generatedAt != null
          ? DateTime.tryParse(result!.generatedAt!)?.toLocal() ?? _fallbackGeneratedAt()
          : _fallbackGeneratedAt();
      setState(() {
        _applyQr(widget.site.id, newKey!, newDate);
        _isLoadingQr = false;
      });
    } catch (error) {
      if (mounted) {
        setState(() => _isLoadingQr = false);
        showErrorMessage(context: context, content: _getErrorMessage(error));
      }
    }
  }

  Future<void> _handleRegenerateQr() async {
    final l10n = context.localizations;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => CommonAlertDialog(
        title: l10n.regenerateQrConfirmTitle,
        content: l10n.regenerateQrWarning,
        positiveButton: ModalButton(
          label: l10n.regenerateQr,
          onPressed: () => Navigator.of(dialogContext).pop(true),
        ),
        negativeButton: ModalButton(
          label: l10n.cancel,
          onPressed: () => Navigator.of(dialogContext).pop(false),
        ),
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _isRegenerating = true);
    try {
      CompanyRepository companyRepository;
      try {
        companyRepository = RepositoryProvider.of<CompanyRepository>(context);
      } catch (_) {
        companyRepository = DependencyHelper.instance<CompanyRepository>();
      }
      final result = await companyRepository.regenerateSiteQrCode(
        siteId: widget.site.id,
        userType: _userType,
      );
      if (mounted) {
        final newKey = result?.qrKey;
        if (!_isScannableQrKey(newKey)) {
          setState(() => _isRegenerating = false);
          showErrorMessage(context: context, content: l10n.noDataFound);
          return;
        }
        final newDate = result?.generatedAt != null
            ? DateTime.tryParse(result!.generatedAt!)?.toLocal() ?? DateTime.now()
            : DateTime.now();

        setState(() {
          _applyQr(widget.site.id, newKey!, newDate);
          _isRegenerating = false;
        });
        showSuccessMessage(context: context, content: l10n.qrRegeneratedSuccess);
      }
    } catch (error) {
      if (mounted) {
        setState(() => _isRegenerating = false);
        showErrorMessage(context: context, content: _getErrorMessage(error));
      }
    }
  }

  String _getErrorMessage(Object error) {
    if (error is InvalidResponseException) {
      final validationErrors = error.errors;
      if (validationErrors != null && validationErrors.isNotEmpty) {
        return validationErrors.values.map((value) => value.toString()).join('\n');
      }
      final message = error.message?.trim();
      if (message != null && message.isNotEmpty) {
        return message;
      }
    }

    if (error is RequestProcessingException) {
      return error.message;
    }

    if (error is ResponseDecryptionException) {
      return error.message;
    }

    return error.toString();
  }

  Future<void> _handleDownloadQr() async {
    setState(() => _isDownloading = true);
    try {
      final l10n = context.localizations;
      final boundary = _qrKeyBound.currentContext?.findRenderObject() as RenderRepaintBoundary?;
      if (boundary == null) {
        setState(() => _isDownloading = false);
        return;
      }
      final image = await boundary.toImage(pixelRatio: 3.0);
      final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      final pngBytes = byteData?.buffer.asUint8List();
      if (pngBytes == null) {
        setState(() => _isDownloading = false);
        return;
      }

      final directory = Platform.isAndroid
          ? Directory('/storage/emulated/0/Download')
          : await getApplicationDocumentsDirectory();

      if (!await directory.exists()) {
        await directory.create(recursive: true);
      }

      final rawSiteName = widget.site.name ?? 'site';
      final cleanSiteName = rawSiteName.replaceAll(RegExp(r'[^\w\s\-]'), '_').replaceAll(' ', '_');
      final timestamp = DateTime.now().millisecondsSinceEpoch;
      final fileName = 'QR_${cleanSiteName}_$timestamp.png';
      final filePath = '${directory.path}/$fileName';

      final file = File(filePath);
      await file.writeAsBytes(pngBytes, flush: true);

      await OpenFile.open(filePath);

      if (mounted) {
        setState(() => _isDownloading = false);
        showSuccessMessage(context: context, content: l10n.fileDownloadedSuccessfully);
      }
    } catch (error) {
      if (mounted) {
        setState(() => _isDownloading = false);
        showErrorMessage(context: context, content: _getErrorMessage(error));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final l10n = context.localizations;
    final siteId = widget.site.id;

    if (siteId.isEmpty) return const SizedBox.shrink();

    final String formattedDate = _formatInTimezone(_generatedAt, widget.siteTimezone);

    // Download button
    final canShowQr = _isScannableQrKey(_qrData);
    final downloadBtn = OutlinedButton.icon(
      onPressed: _isDownloading || !canShowQr ? null : _handleDownloadQr,
      icon: _isDownloading
          ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
          : Icon(Icons.download_rounded, size: 16, color: colorScheme.onPrimaryContainer),
      label: Text(
        l10n.downloadQrCode,
        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: colorScheme.onPrimaryContainer),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      style: OutlinedButton.styleFrom(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
        visualDensity: VisualDensity.compact,
        side: BorderSide(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    );

    // Regenerate button
    final regenerateBtn = widget.canRegenerate
        ? OutlinedButton.icon(
            onPressed: _isRegenerating ? null : _handleRegenerateQr,
            icon: _isRegenerating
                ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                : Icon(Icons.refresh_rounded, size: 16, color: colorScheme.onPrimaryContainer),
            label: Text(
              l10n.regenerateQr,
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, color: colorScheme.onPrimaryContainer),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            style: OutlinedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
              visualDensity: VisualDensity.compact,
              side: BorderSide(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
            ),
          )
        : null;

    // Action buttons row
    final actionButtonsRow = Row(
      children: [
        Expanded(child: downloadBtn),
        if (regenerateBtn != null) ...[
          const Gap(Spacing.small),
          Expanded(child: regenerateBtn),
        ],
      ],
    );

    // QR Image Container
    final qrWidget = RepaintBoundary(
      key: _qrKeyBound,
      child: Container(
        padding: const EdgeInsets.all(Spacing.medium),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color: colorScheme.shadow.applyOpacity(0.06),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
          border: Border.all(color: colorScheme.outline.applyOpacity(0.12)),
        ),
        child: SizedBox(
          width: 160,
          height: 160,
          child: canShowQr
              ? PrettyQrView(
                  qrImage: QrImage(
                    QrCode.fromData(
                      data: _qrData,
                      errorCorrectLevel: QrErrorCorrectLevel.H,
                    ),
                  ),
                  decoration: const PrettyQrDecoration(
                    shape: PrettyQrSmoothSymbol(color: Colors.black),
                  ),
                )
              : Center(
                  child: _isLoadingQr
                      ? const CircularProgressIndicator(strokeWidth: 2)
                      : Icon(Icons.qr_code_2_rounded, size: 48, color: colorScheme.outline),
                ),
        ),
      ),
    );

    // GENERATED AT Box
    final generatedAtBox = Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Spacing.normal),
      decoration: BoxDecoration(
        color: colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: colorScheme.outline.applyOpacity(0.12)),
      ),
      child: Row(
        children: [
          Icon(
            Icons.calendar_today_outlined,
            size: 18,
            color: colorScheme.onSurfaceVariant,
          ),
          const Gap(Spacing.normal),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l10n.generatedAt.toUpperCase(),
                  style: textTheme.labelSmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: colorScheme.onSurfaceVariant,
                    letterSpacing: 0.5,
                  ),
                ),
                const Gap(2),
                Text(
                  formattedDate,
                  style: textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                    color: colorScheme.onSurface,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );

    // WARNING Box
    final warningBox = widget.canRegenerate
        ? Container(
            width: double.infinity,
            padding: const EdgeInsets.all(Spacing.normal),
            decoration: BoxDecoration(
              color: colorScheme.error.applyOpacity(0.08),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: colorScheme.error.applyOpacity(0.25)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(
                  Icons.warning_amber_rounded,
                  size: 20,
                  color: colorScheme.error,
                ),
                const Gap(Spacing.small),
                Expanded(
                  child: Text(
                    l10n.regenerateQrWarning,
                    style: textTheme.bodySmall?.copyWith(
                      color: colorScheme.error,
                      height: 1.35,
                    ),
                  ),
                ),
              ],
            ),
          )
        : null;

    return CommonCard(
      padding: PaddingValue.large,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header: Icon badge + Title
          Row(
            children: [
              Container(
                height: 38,
                width: 38,
                decoration: BoxDecoration(
                  color: colorScheme.surfaceContainerHighest,
                  borderRadius: ShapeBorderRadius.medium,
                  border: Border.all(color: colorScheme.outline.applyOpacity(0.15)),
                ),
                child: Center(
                  child: Icon(
                    Icons.qr_code_2_rounded,
                    color: colorScheme.onPrimaryContainer,
                    size: 20,
                  ),
                ),
              ),
              const Gap(Spacing.normal),
              Expanded(
                child: Text(
                  l10n.siteQrCode,
                  style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ),
          const Gap(Spacing.normal),
          const CommonDivider(paddingSize: Spacing.none),
          const Gap(Spacing.large),
          // QR Image centered
          Center(child: qrWidget),
          const Gap(Spacing.large),
          // Action Buttons
          actionButtonsRow,
          const Gap(Spacing.normal),
          // Generated At
          generatedAtBox,
          if (warningBox != null) ...[
            const Gap(Spacing.normal),
            warningBox,
          ],
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.text,
    required this.colorScheme,
    required this.textTheme,
  });

  final IconData icon;
  final String text;
  final ColorScheme colorScheme;
  final TextTheme textTheme;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: Spacing.small,
      children: [
        Icon(icon, size: 18, color: colorScheme.onPrimaryContainer),
        Expanded(
          child: Text(
            text,
            style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    );
  }
}

class SiteModuleActionCard extends StatelessWidget {
  const SiteModuleActionCard({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final String icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final screenWidth = MediaQuery.of(context).size.width;
    const totalHorizontalPadding = Spacing.large * 2;
    const totalSpacing = Spacing.medium * 2;
    final itemWidth = (screenWidth - totalHorizontalPadding - totalSpacing) / 3;

    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: itemWidth,
        constraints: const BoxConstraints(minHeight: 95, maxHeight: 95),
        padding: const EdgeInsets.all(Spacing.medium),
        decoration: BoxDecoration(
          color: colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: colorScheme.outline.applyOpacity(0.12)),
        ),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            spacing: Spacing.xMedium,
            children: [
              SvgImageFromAsset(icon, height: 26, width: 40, color: colorScheme.onPrimaryContainer),
              Text(
                label,
                style: context.textTheme.titleMedium?.copyWith(fontSize: 12),
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
