import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/company_settings/widget/widget.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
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
    final state= context.read<CompanySettingsCubit>().state;
    return Scaffold(
      bottomNavigationBar: BlocSelector<CompanySettingsCubit, CompanySettingsState,bool>(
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
        child:Form(
          child: CompanySettingsForm(
            state: state.state.value,
            address: state.address.value,
            city: state.city.value,
            country: state.country.value,
            name: state.name.value,
            zipCode: state.zipCode.value,
          ),
        ), /*BlocBuilder<CompanySettingsCubit, CompanySettingsState>(
          builder: (context, state) {
            *//*if (state.isLoading) {
              return SizedBox.shrink();
            }*//*
            return CompanySettingsForm(
              state: state.state.value,
              address: state.address.value,
              city: state.city.value,
              country: state.country.value,
              name: state.name.value,
              zipCode: state.zipCode.value,
            );
          },
        ),*/
      ),
    );
  }
}
