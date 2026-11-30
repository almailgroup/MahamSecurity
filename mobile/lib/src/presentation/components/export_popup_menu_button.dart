import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/data/services/export_service.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/image.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';

extension ExportContextExtension on BuildContext {
  /// Displays a bottom snackbar toast with an "Open" action button for exported files.
  void showExportSuccess(String filePath) {
    if (!mounted) return;
    showSuccessMessageWithAction(
      context: this,
      content: localizations.fileDownloadedSuccessfully,
      actionText: localizations.open,
      onAction: () => ExportService.openDownloadedFile(filePath),
    );
  }
}

/// Custom styled Classic Dropdown (PopupMenuButton) for exporting Excel / PDF options.
/// Uses [PopupMenuPosition.under] and custom offset to open cleanly below the download icon.
class ExportPopupMenuButton extends StatelessWidget {
  final ValueNotifier<bool>? isExportingNotifier;
  final bool isExporting;
  final ValueChanged<int> onSelected;
  final Color? iconColor;

  const ExportPopupMenuButton({
    super.key,
    this.isExportingNotifier,
    this.isExporting = false,
    required this.onSelected,
    this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    if (isExportingNotifier != null) {
      return ValueListenableBuilder<bool>(
        valueListenable: isExportingNotifier!,
        builder: (context, exporting, _) {
          return _buildBody(context, exporting);
        },
      );
    }
    return _buildBody(context, isExporting);
  }

  Widget _buildBody(BuildContext context, bool exporting) {
    if (exporting) {
      return const Padding(
        padding: EdgeInsets.symmetric(horizontal: Spacing.medium),
        child: Center(
          child: SizedBox(
            width: 20,
            height: 20,
            child: CircularProgressIndicator(strokeWidth: 2),
          ),
        ),
      );
    }

    final colorScheme = context.colorScheme;

    return PopupMenuButton<int>(
      position: PopupMenuPosition.under,
      offset: const Offset(0, 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
      ),
      elevation: 6,
      shadowColor: colorScheme.onPrimaryContainer.withValues(alpha: 0.12),
      color: colorScheme.primary,
      icon: SvgImageFromAsset.square(
        SvgIcons.icnDownload,
        color: iconColor ?? colorScheme.onPrimaryContainer,
      ),
      onSelected: onSelected,
      itemBuilder: (context) => [
        PopupMenuItem<int>(
          value: ExportType.excel.value,
          height: 44,
          child: _buildMenuItem(
            context: context,
            iconAsset: SvgIcons.icnExcel,
            label: ExportType.excel.label,
            iconSize: 18,
          ),
        ),
        PopupMenuItem<int>(
          value: ExportType.pdf.value,
          height: 44,
          child: _buildMenuItem(
            context: context,
            iconAsset: SvgIcons.icnPdf,
            label: ExportType.pdf.label,
            iconSize: 16,
          ),
        ),
      ],
    );
  }

  Widget _buildMenuItem({
    required BuildContext context,
    required String iconAsset,
    required String label,
    required double iconSize,
  }) {
    final colorScheme = context.colorScheme;

    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        SizedBox(
          width: 24,
          height: 24,
          child: Center(
            child: SvgImageFromAsset.square(
              iconAsset,
              size: iconSize,
              color: colorScheme.secondary,
            ),
          ),
        ),
        const SizedBox(width: 12),
        Text(
          label,
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: colorScheme.secondary,
          ),
        ),
      ],
    );
  }
}
