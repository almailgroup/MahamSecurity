import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/logic/add_site_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/add_site_state.dart';

class AddSiteView extends StatelessWidget {
  final AddSiteArgs args;

  const AddSiteView({super.key, required this.args});

  Future<void> _onCreateSite(BuildContext context, AddSiteState state) async {
    if (state.state case ProgressStatusSuccess<bool>(result: bool result)) {
      if (result) {
        if (context.mounted) context.pop(result);
      } else {
        showErrorMessage(context: context, content: 'Error');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => AddSiteCubit(
            args: args,
            companyRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
            commonRepository: RepositoryProvider.of(context),
          ),
      child: BlocListener<AddSiteCubit, AddSiteState>(
        listener: _onCreateSite,
        child: const _AddSiteView(),
        listenWhen: (previous, current) => previous.status != current.status,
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
    return Scaffold(
      bottomNavigationBar: BlocSelector<AddSiteCubit, AddSiteState, bool>(
        selector: (state) => state.isValid,
        builder: (context, isValid) {
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  !isValid
                      ? null
                      : () {
                        if (state.args?.moduleType == AddSiteType.add.value) {
                          context.read<AddSiteCubit>().onCreateSite();
                        } else {
                          context.read<AddSiteCubit>().onUpdateSite();
                        }
                      },
              child: Text(state.args?.moduleType == AddSiteType.add.value ? 'Add Site' : 'Edit Site'),
            ),
          );
        },
      ),
      appBar: CustomAppBar(title: state.args?.moduleType == AddSiteType.add.value ? 'Add Site' : 'Edit Site'),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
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
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
