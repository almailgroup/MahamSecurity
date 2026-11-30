import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_cached_pdfview/flutter_cached_pdfview.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/assets.dart';

class DocumentView extends StatelessWidget {
  const DocumentView({super.key, required this.filePath, this.isPdfFromStorage = false});

  final String filePath;
  final bool isPdfFromStorage;

  bool get isPdf => filePath.toLowerCase().endsWith('.pdf');
  bool get isSvg => filePath.toLowerCase().endsWith('.svg');

  Future<String> getResolvedPath() async {

    if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
      return filePath;
    }

    final file = File(filePath);
    final exists = await file.exists();

    if (exists) {
      return filePath;
    } else {
      return '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$filePath';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: const CustomAppBar(),
      body: SafeArea(
        child: FutureBuilder<String>(
          future: getResolvedPath(),
          builder: (context, snapshot) {
            if (!snapshot.hasData) {
              return const Center(child: CircularProgressIndicator());
            }

            final resolvedPath = snapshot.data!;
            final isLocal = resolvedPath.startsWith('/');

            if (isPdf) {
              return isPdfFromStorage
                  ? const PDF().fromPath(resolvedPath)
                  : const PDF().fromUrl(
                      resolvedPath,
                      placeholder: (progress) => const Center(child: CircularProgressIndicator()),
                      errorWidget: (error) => Center(child: Text(AppLocalizations.of(context).failedToLoadPdf)),
                    );
            } else if (isSvg) {
              return Center(
                child: InteractiveViewer(
                  panEnabled: true,
                  minScale: 0.5,
                  maxScale: 5.0,
                  child: isLocal
                      ? SvgPicture.file(File(resolvedPath), fit: BoxFit.contain)
                      : SvgImageFromNetwork(
                          resolvedPath,
                          width: context.width,
                          height: context.height,
                          fit: BoxFit.contain,
                          placeholderBuilder: (context) => const ImageFromAsset(AppImages.placeholder, fit: BoxFit.cover),
                        ),
                ),
              );
            } else {
              return Center(
                child: InteractiveViewer(
                  panEnabled: true,
                  minScale: 0.5,
                  maxScale: 5.0,
                  child: isLocal
                      ? Image.file(File(resolvedPath), fit: BoxFit.contain)
                      : CachedNetworkImage(
                          width: context.width,
                          height: context.height,
                          imageUrl: resolvedPath,
                          fit: BoxFit.contain,
                          placeholder: (context, url) => SizedBox(
                            width: context.width,
                            height: context.height,
                            child: const ImageFromAsset(AppImages.placeholder, fit: BoxFit.cover),
                          ),
                          errorWidget: (context, url, error) => const Icon(Icons.error),
                        ),
                ),
              );
            }
          },
        ),
      ),
    );
  }
}
