import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';

class BuildFileGrid extends StatelessWidget {
  final VoidCallback onAddMoreDocuments;

  const BuildFileGrid({super.key, required this.onAddMoreDocuments});

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      GuardEntryCubit,
      GuardEntryState,
      ({List<dynamic> selectImageList, List<GuardDocument> guardDocuments})
    >(
      selector: (state) => (selectImageList: state.selectImageList, guardDocuments: state.guardDocuments),
      builder: (context, stateData) {
        final selectImageList = stateData.selectImageList;
        return GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: selectImageList.length >= 6 ? 6 : selectImageList.length + 1,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 3,
            crossAxisSpacing: 16,
            mainAxisSpacing: 16,
            childAspectRatio: 1,
          ),
          itemBuilder: (context, index) {
            if (index == selectImageList.length && selectImageList.length < 6) {
              return AddMoreFileButton(onSubmitPressed: onAddMoreDocuments);
            }
            final filePath =
                selectImageList[index].runtimeType == String ? selectImageList[index] : selectImageList[index].path;
            bool hasImage = (filePath as String).isImage;
            return Material(
              borderRadius: ShapeBorderRadius.normal,
              child: Stack(
                children: [
                  if (hasImage)
                    ClipRRect(
                      borderRadius: ShapeBorderRadius.normal,
                      child:
                          selectImageList[index].runtimeType == String
                              ? CachedNetworkImage(
                                imageUrl: '${AppEnvironment.fromDartEnvironment().apiBaseUrl}/uploads/$filePath',
                                fit: BoxFit.cover,
                                height: context.height,
                                width: context.width,
                                placeholder:
                                    (context, url) =>
                                        const Center(child: SvgImageFromAsset.square(SvgIcons.placeholder, size: 40)),
                              )
                              : Image.file(
                                File(filePath),
                                width: context.width,
                                height: context.height,
                                fit: BoxFit.cover,
                              ),
                    )
                  else
                    PickedPdfView(filePath: filePath),
                  Positioned(
                    right: 4,
                    top: 4,
                    child: InkWell(
                      borderRadius: ShapeBorderRadius.normal,
                      onTap: () {
                        context.read<GuardEntryCubit>().removeFile(index);
                      },
                      child: Container(
                        padding: PaddingValue.xSmall,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: context.colorScheme.onPrimary),
                        child: Icon(Icons.clear, size: 16, color: context.colorScheme.onSurface),
                      ),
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
              SvgIcons.imageUpload,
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
          SvgImageFromAsset.square(SvgIcons.pdf, size: size ?? 25),
          const Gap(Spacing.xSmall),
          Text(filePath.split('/').last.toString(), maxLines: 1, overflow: TextOverflow.ellipsis),
        ],
      ),
    );
  }
}
