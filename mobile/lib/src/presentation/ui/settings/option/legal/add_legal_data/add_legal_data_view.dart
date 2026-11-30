import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/legal/add_legal_data/logic/add_legal_data_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/legal/add_legal_data/logic/add_legal_data_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/legal/add_legal_data/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/localization.dart';
import '../../../../../logic/user_profile.dart';

class AddLegalDataView extends StatelessWidget {
  final LegalDataRequest? args;

  const AddLegalDataView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AddLegalDataState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).successfullyUpdatedData);
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = args?.type == LegalData.privacyPolicy.value
        ? context.localizations.privacyPolicy
        : args?.type == LegalData.termsAndConditions.value
        ? context.localizations.termsAndConditions
        : args?.type == LegalData.endUserLicense.value
        ? context.localizations.endUserLicense
        : context.localizations.privacyPolicy;

    return BlocProvider(
      create: (context) => AddLegalDataCubit(
        args: args,
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddLegalDataCubit, AddLegalDataState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: _AddLegalDataView(title: title, args: args),
      ),
    );
  }
}

class _AddLegalDataView extends StatefulWidget {
  final String title;
  final LegalDataRequest? args;

  const _AddLegalDataView({required this.title, required this.args});

  @override
  State<_AddLegalDataView> createState() => _AddLegalDataViewState();
}

class _AddLegalDataViewState extends State<_AddLegalDataView> with TickerProviderStateMixin {
  static const _languages = [Language.english, Language.arabic, Language.hindi, Language.urdu];

  late final TabController _tabController;

  String get _selectedLanguage => _languages[_tabController.index].languageCode;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: _languages.length, vsync: this);
    final cubit = context.read<AddLegalDataCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getLegalData(cubit.state.args?.type ?? LegalData.privacyPolicy.value, _selectedLanguage);
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.companyCmsPageView.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: localizations.legalData),
        body: const AccessDeniedView(),
      );
    }

    bool changePolicyPermission = isSupervisor
        ? rolePermissionList.contains(RolePermissionEnum.companyCmsUpdate.key)
        : true;
    return Scaffold(
      bottomNavigationBar: !changePolicyPermission
          ? null
          : BottomButtonView(
              child: BlocSelector<AddLegalDataCubit, AddLegalDataState, ({bool isValid, LegalDataRequest? args})>(
                selector: (state) => (isValid: state.isValid, args: state.args),
                builder: (context, value) {
                  return ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: !value.isValid
                        ? null
                        : () async => await context.read<AddLegalDataCubit>().addLegalData(
                            value.args?.type ?? LegalData.privacyPolicy.value,
                            _selectedLanguage,
                          ),
                    child: Text(localizations.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
                  );
                },
              ),
            ),
      appBar: CustomAppBar(title: widget.title),
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: FillTabBar(
              isScrollable: true,
              labelPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
              tabs: [for (final language in _languages) Tab(text: language.name)],
              controller: _tabController,
              onTap: (value) {
                context.read<AddLegalDataCubit>().getLegalData(
                  widget.args?.type ?? LegalData.privacyPolicy.value,
                  _languages[value].languageCode,
                );
                setState(() => _tabController.animateTo(value));
              },
            ),
          ),
          SliverToBoxAdapter(
            child: SizedBox(
              height: MediaQuery.of(context).size.height * 0.8,
              child: _LegalDataLanguageForm(
                key: ValueKey(_tabController.index),
                changePolicyPermission: changePolicyPermission,
                args: widget.args,
                lang: _selectedLanguage,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _LegalDataLanguageForm extends StatelessWidget {
  final bool changePolicyPermission;
  final LegalDataRequest? args;
  final String lang;

  const _LegalDataLanguageForm({super.key, required this.changePolicyPermission, required this.lang, this.args});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: PaddingValue.large,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: ConstrainedBox(
              constraints: LayoutConstraints.forms,
              child: Form(
                child: IgnorePointer(
                  ignoring: !changePolicyPermission,
                  child: AddLegalDataForm(
                    args: args ?? LegalDataRequest(type: args?.type ?? LegalData.privacyPolicy.value, lang: lang),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
