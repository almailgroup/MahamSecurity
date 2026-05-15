import 'dart:io';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/permission_delegate.dart';

class BuildFileGrid extends StatelessWidget {
  final VoidCallback onAddMoreDocuments;
  final void Function(int index) onRemoveFile;
  final void Function(String filePath) onDocumentTap;
  final bool showUploadFileButton;
  final bool showRemoveImageButton;

  final List<dynamic> selectImageList;

  const BuildFileGrid({
    super.key,
    required this.onAddMoreDocuments,
    required this.selectImageList,
    required this.onRemoveFile,
    required this.onDocumentTap,
    this.showUploadFileButton = true,
    this.showRemoveImageButton = true,
  });

  @override
  Widget build(BuildContext context) {
    return GridView.builder(
      shrinkWrap: true,
      padding: EdgeInsets.zero,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: selectImageList.length >= 6
          ? 6
          : !showUploadFileButton
          ? selectImageList.length
          : selectImageList.length + 1,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 3,
        crossAxisSpacing: 16,
        mainAxisSpacing: 16,
        childAspectRatio: 1,
      ),
      itemBuilder: (context, index) {
        if (index == selectImageList.length && selectImageList.length < 6 && showUploadFileButton) {
          return AddMoreFileButton(onSubmitPressed: onAddMoreDocuments);
        }
        final filePath = selectImageList[index].runtimeType == String
            ? selectImageList[index]
            : selectImageList[index].path;
        bool isSvg = (filePath as String).toLowerCase().endsWith('.svg');
        bool hasImage = filePath.isImage || isSvg;
        return Material(
          borderRadius: ShapeBorderRadius.normal,
          child: GestureDetector(
            onTap: () => onDocumentTap(filePath),
            child: Stack(
              children: [
                if (hasImage)
                  Container(
                    decoration: BoxDecoration(
                      border: Border.all(color: context.colorScheme.outline.applyOpacity(0.4)),
                      borderRadius: ShapeBorderRadius.medium,
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadiusGeometry.circular(11),
                      child: selectImageList[index].runtimeType == String
                          ? (isSvg
                              ? SvgImageFromNetwork(
                                  '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$filePath',
                                  fit: BoxFit.cover,
                                  height: context.height,
                                  width: context.width,
                                  placeholderBuilder: (context) =>
                                      const ImageFromAsset(AppImages.placeholder, fit: BoxFit.contain),
                                )
                              : CachedNetworkImage(
                                  imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$filePath',
                                  fit: BoxFit.cover,
                                  height: context.height,
                                  width: context.width,
                                  placeholder: (context, url) =>
                                      const ImageFromAsset(AppImages.placeholder, fit: BoxFit.contain),
                                ))
                          : (isSvg
                              ? SvgPicture.file(
                                  File(filePath),
                                  width: context.width,
                                  height: context.height,
                                  fit: BoxFit.cover,
                                  placeholderBuilder: (context) =>
                                      const ImageFromAsset(AppImages.placeholder, fit: BoxFit.contain),
                                )
                              : Image.file(File(filePath), width: context.width, height: context.height, fit: BoxFit.cover)),
                    ),
                  )
                else
                  PickedPdfView(filePath: filePath),
                if (showRemoveImageButton) ...[
                  Positioned(
                    right: 4,
                    top: 4,
                    child: InkWell(
                      borderRadius: ShapeBorderRadius.normal,
                      onTap: () => onRemoveFile(index),
                      child: Container(
                        padding: PaddingValue.xSmall,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.primary),
                        child: Icon(Icons.clear, size: 16, color: context.colorScheme.onPrimary),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}

Future<void> sosLocationPermission(BuildContext context, VoidCallback onTap) async {
  final permissionDelegate = LocationPermissionDelegate(context);
  bool hasPermission = await permissionDelegate.hasPermission;
  if (!hasPermission) {
    permissionDelegate.showPermissionDeniedAlert();
    return;
  }
  if (hasPermission) onTap.call();
}

class AddMoreFileButton extends StatelessWidget {
  final VoidCallback onSubmitPressed;

  const AddMoreFileButton({super.key, required this.onSubmitPressed});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: ShapeBorderRadius.normal,
      onTap: onSubmitPressed,
      child: Container(
        padding: PaddingValue.small,
        decoration: BoxDecoration(
          borderRadius: ShapeBorderRadius.normal,
          color: context.theme.colorScheme.surfaceContainerHighest,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SvgImageFromAsset.square(
              size: 30,
              SvgIcons.icnUploadImage,
              fit: BoxFit.cover,
              color: context.colorScheme.primary,
            ),
            const Gap(Spacing.small),
            Text(AppLocalizations.of(context).uploadFileText, maxLines: 2, overflow: TextOverflow.ellipsis),
          ],
        ),
      ),
    );
  }
}

class PickedPdfView extends StatelessWidget {
  final dynamic filePath;
  final double? size;

  const PickedPdfView({super.key, this.filePath, this.size});

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    return Container(
      width: context.width,
      padding: PaddingValue.small,
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        border: Border.all(color: context.colorScheme.onPrimary),
        borderRadius: ShapeBorderRadius.small,
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          SvgImageFromAsset.square(SvgIcons.icnPdf, size: size ?? 25),
          const Gap(Spacing.xSmall),
          Text(filePath.split('/').last.toString(), maxLines: 1, overflow: TextOverflow.ellipsis),
        ],
      ),
    );
  }
}

Future<void> logout(BuildContext context, {required VoidCallback onTap}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.logout, fit: BoxFit.cover),
        title: context.localizations.logout,
        description: context.localizations.logoutDesc,
        action: ElevatedButton(
          onPressed: onTap,
          style: ElevatedButtonPrimaryStyle(context),
          child: Text(context.localizations.logout),
        ),
      );
    },
  );
}

Future<void> deActiveAccount(BuildContext context, {required VoidCallback onTap}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.cancel, fit: BoxFit.cover),
        title: context.localizations.deactiveAccount,
        description: context.localizations.areYouSureYouWantToDeactiveAccount,
        action: ElevatedButton(
          onPressed: onTap,
          style: ElevatedButtonPrimaryStyle(context),
          child: Text(context.localizations.deactiveAccount),
        ),
      );
    },
  );
}

class ShieldClipper extends CustomClipper<Path> {
  @override
  Path getClip(Size size) {
    final path = Path();
    final width = size.width;
    final height = size.height;

    // Top center
    path.moveTo(width * 0.5, 0);

    // Top-right curve to shoulder
    path.lineTo(width * 0.95, height * 0.25);

    // Right side curve to bottom
    path.quadraticBezierTo(width * 0.95, height * 0.75, width * 0.5, height);

    // Left side curve to top-left shoulder
    path.quadraticBezierTo(width * 0.05, height * 0.75, width * 0.05, height * 0.25);

    // Back to top center
    path.lineTo(width * 0.5, 0);

    path.close();
    return path;
  }

  @override
  bool shouldReclip(CustomClipper<Path> oldClipper) => false;
}

Future<List<PlatformFile>> pickFiles({
  required BuildContext context,
  int maxFilesCount = 10,
  int maxFileSizeMb = 30,
  int currentFileCount = 0,
  List<String> allowedExtensions = const ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
  bool allowMultiple = false,
}) async {
  final result = await FilePicker.platform.pickFiles(
    type: FileType.custom,
    allowMultiple: allowMultiple,
    allowedExtensions: allowedExtensions,
    withData: true,
  );

  if (result == null) return [];

  List<PlatformFile> unsupportedFiles = [];
  List<PlatformFile> overSizedFiles = [];
  List<PlatformFile> validFiles = [];

  for (final file in result.files) {
    final fileExtension = file.extension?.toLowerCase();
    if (!allowedExtensions.contains(fileExtension)) {
      unsupportedFiles.add(file);
    } else if ((file.size / (1024 * 1024)) > maxFileSizeMb) {
      overSizedFiles.add(file);
    } else if (file.bytes != null) {
      validFiles.add(file);
    }
  }

  if (unsupportedFiles.isNotEmpty && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.filesUnsupportedTypeDesc);
  }

  if (overSizedFiles.isNotEmpty && context.mounted) {
    showErrorMessage(context: context, content: context.localizations.fileSizeLimit(maxFileSizeMb));
  }
  int remainingSlots = maxFilesCount - currentFileCount;
  if (validFiles.length > remainingSlots && context.mounted) {
    validFiles = validFiles.take(remainingSlots).toList();
    showErrorMessage(context: context, content: context.localizations.fileCountLimit(maxFilesCount));
  }

  return validFiles;
}
