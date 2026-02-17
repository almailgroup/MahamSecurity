import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_cached_pdfview/flutter_cached_pdfview.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/assets.dart';
import 'package:security_saas/src/utils/log.dart';

class DocumentView extends StatelessWidget {
  const DocumentView({super.key, required this.filePath, this.isPdfFromStorage = false});

  final String filePath;
  final bool isPdfFromStorage;

  bool get isPdf => filePath.toLowerCase().endsWith('.pdf');

  Future<String> getResolvedPath() async {
    final file = File(filePath);
    final exists = await file.exists();

    if (exists) {
      return filePath;
    } else {
      return '${AppEnvironment.fromDartEnvironment().apiBaseUrl}/uploads/$filePath';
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
                          placeholder: (context, url) => const ImageFromAsset(AppImages.placeholder, fit: BoxFit.cover),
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
