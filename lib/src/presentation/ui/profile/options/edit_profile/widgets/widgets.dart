import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/color_safe_area.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

class CommonPickImageContain extends StatelessWidget {
  final void Function() onTap;
  final String icon;
  final String title;

  const CommonPickImageContain({super.key, required this.onTap, required this.icon, required this.title});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: ShapeBorderRadius.small,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Spacing.small, horizontal: Spacing.xSmall),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: PaddingValue.medium,
                decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.primary.applyOpacity(0.1)),
                child: SvgImageFromAsset(icon, height: 30, color: context.colorScheme.primary),
              ),
              const Gap(Spacing.xSmall),
              Text(title, textAlign: TextAlign.center),
            ],
          ),
        ),
      ),
    );
  }
}

class _PickImageOptionsLayout extends StatelessWidget {
  const _PickImageOptionsLayout({
    required this.onTapCamera,
    required this.onTapGallery,
    required this.cameraLabel,
    required this.galleryLabel,
  });

  final VoidCallback onTapCamera;
  final VoidCallback onTapGallery;
  final String cameraLabel;
  final String galleryLabel;

  @override
  Widget build(BuildContext context) {
    final cameraOption = CommonPickImageContain(onTap: onTapCamera, icon: SvgIcons.icnCamera, title: cameraLabel);
    final galleryOption = CommonPickImageContain(onTap: onTapGallery, icon: SvgIcons.icnGallery, title: galleryLabel);

    return LayoutBuilder(
      builder: (context, constraints) {
        final useVerticalLayout = constraints.maxWidth < 320;

        if (useVerticalLayout) {
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              cameraOption,
              const CommonDivider(paddingSize: Spacing.small),
              galleryOption,
            ],
          );
        }

        return IntrinsicHeight(
          child: Row(
            children: [
              Expanded(child: cameraOption),
              const CommonVerticalDivider(height: null),
              Expanded(child: galleryOption),
            ],
          ),
        );
      },
    );
  }
}

Future<void> _showPickImageBottomSheet(
  BuildContext context, {
  required String title,
  required VoidCallback onTapCamera,
  required VoidCallback onTapGallery,
  required String cameraLabel,
  required String galleryLabel,
}) {
  return showModalBottomSheet<void>(
    context: context,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
    builder: (sheetContext) {
      return ColorSafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Gap(Spacing.medium),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(child: Text(title, style: sheetContext.textTheme.titleMedium)),
                  IconButton(
                    icon: Icon(Icons.close, color: sheetContext.colorScheme.onSurface),
                    onPressed: () => sheetContext.pop(),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.small),
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.large),
              child: _PickImageOptionsLayout(
                onTapCamera: onTapCamera,
                onTapGallery: onTapGallery,
                cameraLabel: cameraLabel,
                galleryLabel: galleryLabel,
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> _showPickImageDialog(
  BuildContext context, {
  required String title,
  required VoidCallback onTapCamera,
  required VoidCallback onTapGallery,
  required String cameraLabel,
  required String galleryLabel,
}) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return CommonAlertDialog(
        title: title,
        customContent: SingleChildScrollView(
          child: Padding(
            padding: const EdgeInsetsDirectional.only(top: Spacing.medium, bottom: Spacing.normal),
            child: _PickImageOptionsLayout(
              onTapCamera: onTapCamera,
              onTapGallery: onTapGallery,
              cameraLabel: cameraLabel,
              galleryLabel: galleryLabel,
            ),
          ),
        ),
      );
    },
  );
}

Future<void> onPickPhotos(
  BuildContext context, {
  required VoidCallback onTapCamera,
  required VoidCallback onTapGallery,
  String? title,
}) async {
  final l10n = context.localizations;
  final useBottomSheet = MediaQuery.sizeOf(context).width < AdaptiveLayoutBreakpoints.compat;

  if (useBottomSheet) {
    await _showPickImageBottomSheet(
      context,
      title: title ?? l10n.editProfilePicture,
      onTapCamera: onTapCamera,
      onTapGallery: onTapGallery,
      cameraLabel: l10n.camera,
      galleryLabel: l10n.gallery,
    );
  } else {
    await _showPickImageDialog(
      context,
      title: title ?? l10n.editProfilePicture,
      onTapCamera: onTapCamera,
      onTapGallery: onTapGallery,
      cameraLabel: l10n.camera,
      galleryLabel: l10n.gallery,
    );
  }
}

class _PickDocumentOptionsLayout extends StatelessWidget {
  const _PickDocumentOptionsLayout({
    required this.onTapCamera,
    required this.onTapFile,
    required this.cameraLabel,
    required this.fileLabel,
  });

  final VoidCallback onTapCamera;
  final VoidCallback onTapFile;
  final String cameraLabel;
  final String fileLabel;

  @override
  Widget build(BuildContext context) {
    final cameraOption = CommonPickImageContain(onTap: onTapCamera, icon: SvgIcons.icnCamera, title: cameraLabel);
    final fileOption = CommonPickImageContain(onTap: onTapFile, icon: SvgIcons.icnUploadDocument, title: fileLabel);

    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth < 320) {
          return Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              cameraOption,
              const CommonDivider(paddingSize: Spacing.small),
              fileOption,
            ],
          );
        }

        return IntrinsicHeight(
          child: Row(
            children: [
              Expanded(child: cameraOption),
              const CommonVerticalDivider(height: null),
              Expanded(child: fileOption),
            ],
          ),
        );
      },
    );
  }
}

Future<void> _showPickDocumentBottomSheet(
  BuildContext context, {
  required String title,
  required VoidCallback onTapCamera,
  required VoidCallback onTapFile,
  required String cameraLabel,
  required String fileLabel,
}) {
  return showModalBottomSheet<void>(
    context: context,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
    builder: (sheetContext) {
      return ColorSafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Gap(Spacing.medium),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(child: Text(title, style: sheetContext.textTheme.titleMedium)),
                  IconButton(
                    icon: Icon(Icons.close, color: sheetContext.colorScheme.onSurface),
                    onPressed: () => sheetContext.pop(),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.small),
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.large),
              child: _PickDocumentOptionsLayout(
                onTapCamera: onTapCamera,
                onTapFile: onTapFile,
                cameraLabel: cameraLabel,
                fileLabel: fileLabel,
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> _pickDocumentFromCamera(
  BuildContext context, {
  required int maxFileSizeMb,
  required void Function(List<dynamic> files) onFilesPicked,
}) async {
  cameraPermission(context, () async {
    final image = await ImagePicker().pickImage(source: ImageSource.camera, imageQuality: 85);
    if (!context.mounted || image == null) return;

    final fileSize = await image.length();
    if (!context.mounted) return;
    if (fileSize / (1024 * 1024) > maxFileSizeMb) {
      showErrorMessage(context: context, content: context.localizations.fileSizeLimit(maxFileSizeMb));
      return;
    }

    if (!context.mounted) return;
    onFilesPicked([image]);
    FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
  });
}

Future<void> _pickDocumentsFromFiles(
  BuildContext context, {
  required int currentFileCount,
  required int maxFilesCount,
  required int maxFileSizeMb,
  required List<String> allowedExtensions,
  required bool allowMultiple,
  required void Function(List<dynamic> files) onFilesPicked,
}) async {
  storagePermission(context, () async {
    final files = await pickFiles(
      context: context,
      allowedExtensions: allowedExtensions,
      allowMultiple: allowMultiple,
      maxFileSizeMb: maxFileSizeMb,
      maxFilesCount: maxFilesCount,
      currentFileCount: currentFileCount,
    );
    if (context.mounted && files.isNotEmpty) {
      onFilesPicked(files);
      FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
    }
  });
}

Future<void> onPickDocuments(
  BuildContext context, {
  required void Function(List<dynamic> files) onFilesPicked,
  required int currentFileCount,
  int maxFilesCount = 6,
  int maxFileSizeMb = 30,
  List<String> allowedExtensions = const ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
  bool allowMultiple = true,
}) async {
  if (currentFileCount >= maxFilesCount) {
    showErrorMessage(context: context, content: context.localizations.fileCountLimit(maxFilesCount));
    return;
  }

  final l10n = context.localizations;

  await _showPickDocumentBottomSheet(
    context,
    title: l10n.uploadDocuments,
    onTapCamera: () {
      context.pop();
      _pickDocumentFromCamera(context, maxFileSizeMb: maxFileSizeMb, onFilesPicked: onFilesPicked);
    },
    onTapFile: () {
      context.pop();
      _pickDocumentsFromFiles(
        context,
        currentFileCount: currentFileCount,
        maxFilesCount: maxFilesCount,
        maxFileSizeMb: maxFileSizeMb,
        allowedExtensions: allowedExtensions,
        allowMultiple: allowMultiple,
        onFilesPicked: onFilesPicked,
      );
    },
    cameraLabel: l10n.camera,
    fileLabel: l10n.uploadFile,
  );
}

Future<void> storagePermission(BuildContext context, VoidCallback onTap) async {
  final permissionDelegate = StoragePermissionDelegate(context);
  bool hasPermission = await permissionDelegate.hasPermission;
  if (!hasPermission) {
    permissionDelegate.showPermissionDeniedAlert();
    return;
  }
  onTap.call();
}

Future<void> cameraPermission(BuildContext context, VoidCallback onTap) async {
  final permissionDelegate = CameraPermissionDelegate(context);
  bool hasPermission = await permissionDelegate.hasPermission;
  if (!hasPermission) {
    permissionDelegate.showPermissionDeniedAlert();
    return;
  }
  onTap.call();
}

class UserTypeButtonView extends StatelessWidget {
  final Color buttonColor;
  final String text;

  const UserTypeButtonView({super.key, required this.buttonColor, required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.xSmall),
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.xSmall,
        border: Border.all(color: buttonColor.applyOpacity(0.4)),
        color: buttonColor.applyOpacity(0.1),
      ),
      child: Text(text, style: context.textTheme.bodySmall?.copyWith(color: buttonColor)),
    );
  }
}
