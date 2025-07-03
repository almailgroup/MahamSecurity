import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/company_settings/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../../../../logic/user_profile/user_profile_bloc.dart';
import 'logic/company_settings_cubit.dart';
import 'logic/company_settings_state.dart';

class CompanySettingsView extends StatelessWidget {
  const CompanySettingsView({super.key});

  void _onStatusChanged(BuildContext context, CompanySettingsState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).companySettingsUpdatedSuccessfully);
      if (context.mounted) context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (_) => CompanySettingsCubit(
            companyRepository: RepositoryProvider.of(context),
            commonRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<CompanySettingsCubit, CompanySettingsState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onStatusChanged,
        child: const _CompanySettingView(),
      ),
    );
  }
}

class _CompanySettingView extends StatefulWidget {
  const _CompanySettingView();

  @override
  State<_CompanySettingView> createState() => _CompanySettingViewState();
}

class _CompanySettingViewState extends State<_CompanySettingView> {
  CompanySettingsCubit get cubit => BlocProvider.of<CompanySettingsCubit>(context);

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final state = context.read<CompanySettingsCubit>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      bottomNavigationBar:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.companySettingUpdate.key))
              ? null
              : BlocSelector<CompanySettingsCubit, CompanySettingsState, bool>(
                selector: (state) => state.isValid,
                builder: (context, isValid) {
                  return BottomButtonView(
                    child: ElevatedButton(
                      style: ElevatedButtonPrimaryStyle(context),
                      onPressed: !isValid ? null : () => context.read<CompanySettingsCubit>().onCreateCompanyProfile(),
                      child: Text(l10n.update, style: TextStyle(color: context.colorScheme.onPrimary)),
                    ),
                  );
                },
              ),
      appBar: CustomAppBar(title: l10n.companySettings),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: Form(
          child: IgnorePointer(
            ignoring:
                {UserType.supervisor}.contains(userType) &&
                !(rolePermissionList.contains(RolePermissionEnum.companySettingUpdate.key)),
            child: CompanySettingsForm(
              state: state.state.value,
              address: state.address.value,
              city: state.city.value,
              country: state.country.value,
              name: state.name.value,
              zipCode: state.zipCode.value,
            ),
          ),
        ) /*BlocBuilder<CompanySettingsCubit, CompanySettingsState>(
          builder: (context, state) {
            */ /*if (state.isLoading) {
              return SizedBox.shrink();
            }*/ /*
            return CompanySettingsForm(
              state: state.state.value,
              address: state.address.value,
              city: state.city.value,
              country: state.country.value,
              name: state.name.value,
              zipCode: state.zipCode.value,
            );
          },
        ),*/,
      ),
    );
  }
}
