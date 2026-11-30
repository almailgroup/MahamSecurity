import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/widgets/settings_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class LegalDataView extends StatelessWidget {
  const LegalDataView({super.key});

  @override
  Widget build(BuildContext context) {
    return const _LegalDataView();
  }
}

class _LegalDataView extends StatelessWidget {
  const _LegalDataView();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.companyCmsPageView.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: localizations.legalData),
        body: const AccessDeniedView(),
      );
    }
    List<Widget> buildLegalDataWidgets(BuildContext context, UserType? userType, AppLocalizations localizations) {
      final Map<String, LegalData> legalItems = {
        localizations.privacyPolicy: LegalData.privacyPolicy,
        localizations.termsAndConditions: LegalData.termsAndConditions,
        localizations.endUserLicense: LegalData.endUserLicense,
      };

      String getRoute() {
        return {UserType.guard}.contains(userType)
            ? '${context.currentPath}/legal-data-details'
            : '${context.currentPath}/add-legal-data';
      }

      return legalItems.entries.map((entry) {
        return MenuListWidget(
          showIcon: false,
          title: entry.key,
          onTap: () => context.push(getRoute(), extra: LegalDataRequest(type: entry.value.value)),
        );
      }).toList();
    }

    return Scaffold(
      appBar: CustomAppBar(title: localizations.legalData),
      body: Scrollbar(
        child: CustomScrollView(
          slivers: [
            const SliverGap(Spacing.normal),
            buildSectionWidget(
              context: context,
              title: localizations.legalData,
              items: buildLegalDataWidgets(context, userType, localizations),
            ),
          ],
        ),
      ),
    );
  }
}
