import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/logic/add_site_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/add_site_state.dart';

class AddSiteView extends StatelessWidget {
  final AddSiteArgs args;

  const AddSiteView({super.key, required this.args});

  Future<void> _onCreateSite(BuildContext context, AddSiteState state) async {
    if (state.status case ProgressStatusSuccess<bool>()) {
      args.moduleType == AddSiteType.add.value
          ? showSuccessMessage(context: context, content: AppLocalizations.of(context).siteCreatedSuccessfully)
          : showSuccessMessage(context: context, content: AppLocalizations.of(context).siteEditedSuccessfully);
      if (context.mounted) context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddSiteCubit(
        args: args,
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        commonRepository: RepositoryProvider.of(context),
      ),
      child: BlocListener<AddSiteCubit, AddSiteState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onCreateSite,
        child: const _AddSiteView(),
      ),
    );
  }
}

class _AddSiteView extends StatefulWidget {
  const _AddSiteView();

  @override
  State<_AddSiteView> createState() => _AddSiteViewState();
}

class _AddSiteViewState extends State<_AddSiteView> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AddSiteCubit>().getCountryList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = context.read<AddSiteCubit>().state;
    final l10n = context.localizations;
    final isAddMode = state.args?.moduleType == AddSiteType.add.value;

    return PermissionGuard(
      permissionKey: isAddMode ? RolePermissionEnum.siteAdd.key : RolePermissionEnum.siteUpdate.key,
      title: isAddMode ? l10n.addSite : l10n.editSite,
      child: Scaffold(
      bottomNavigationBar: BlocSelector<AddSiteCubit, AddSiteState, bool>(
        selector: (state) => state.isValid,
        builder: (context, isValid) {
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !isValid
                  ? null
                  : () {
                      if (state.args?.moduleType == AddSiteType.add.value) {
                        context.read<AddSiteCubit>().onCreateSite();
                      } else {
                        context.read<AddSiteCubit>().onUpdateSite();
                      }
                    },
              child: Text(
                state.args?.moduleType == AddSiteType.add.value ? l10n.create : l10n.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            ),
          );
        },
      ),
      appBar: CustomAppBar(title: state.args?.moduleType == AddSiteType.add.value ? l10n.addSite : l10n.editSite),
      body: SingleChildScrollView(
        child: BlocBuilder<AddSiteCubit, AddSiteState>(
          builder: (context, state) {
            return Column(
              children: [
                AddSiteForm(
                  name: state.name.value,
                  email: state.email.value,
                  mobile: state.mobile.value,
                  address: state.address.value,
                  password: state.password.value,
                  country: state.country.value,
                  state: (state.state.value.isEmpty) ? '' : state.state.value,
                  city: (state.city.value.isEmpty) ? '' : state.city.value,
                  radius: state.radius.value,
                  displayAddress: state.fullAddress.value,
                  latLng: state.latLng,
                ),
              ],
            );
          },
        ),
      ),
    ));
  }
}
