import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/ui/site_detail/widgets/widgets.dart';

class SiteQrCodeView extends StatelessWidget {
  const SiteQrCodeView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((bloc) => bloc.state.data);

    final siteId = userData?.id ?? '';

    if (siteId.isEmpty) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.siteQrCode),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Text(l10n.noDataFound, style: context.textTheme.bodyMedium, textAlign: TextAlign.center),
          ),
        ),
      );
    }

    final DateTime? generatedAt = userData?.qrGeneratedAt != null ? DateTime.tryParse(userData!.qrGeneratedAt!) : null;

    final String? siteTimezone = userData?.attendanceTimezone?.isNotEmpty == true
        ? userData!.attendanceTimezone
        : userData?.companyDetails?.attendanceTimezone;

    final site = SiteData(
      id: siteId,
      name: userData?.name,
      qrKey: userData?.qrKey,
      updatedAt: generatedAt,
      createdAt: userData?.createdAt,
    );

    return Scaffold(
      appBar: CustomAppBar(title: l10n.siteQrCode),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [SiteQrCodeCard(site: site, siteTimezone: siteTimezone)],
      ),
    );
  }
}
