import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_quill/flutter_quill.dart';
import 'package:security_saas/src/app/app.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/theme/theme_bloc.dart';
import 'routes/routes.dart';

class SecuritySaasApp extends StatefulWidget {
  const SecuritySaasApp({super.key, required this.navigatorKey});

  final GlobalKey<NavigatorState> navigatorKey;

  static SecuritySaasAppState of(BuildContext context) {
    final state = context.findAncestorStateOfType<SecuritySaasAppState>();
    assert(state != null, 'No SecuritySaasApp found in context!');
    return state!;
  }

  @override
  State<SecuritySaasApp> createState() => SecuritySaasAppState();
}

class SecuritySaasAppState extends State<SecuritySaasApp> {
  final RouteObserver routeObserver = RouteObserver();
  late final AppRoutes _appRouteGenerator;

  @override
  void initState() {
    super.initState();
    Bloc.observer = AppBlocObserver(widget.navigatorKey);

    final userProfileState = context.read<UserProfileBloc>().state;
    _appRouteGenerator = AppRoutes(
      navigatorKey: widget.navigatorKey,
      userAuthorized: userProfileState.isUserAuthorized,
    );

    if (userProfileState.isUserAuthorized) {
      context.read<UserProfileBloc>().add(const FetchUserProfile());
    }
    context.read<NotificationBloc>().add(const NotificationInitialize());
  }

  void _onUserAuthorizedStatusChanged(BuildContext context, UserProfileState state) {
    _appRouteGenerator.userAuthorized = state.isUserAuthorized;
  }

  void _onForceLogout(BuildContext context, MainNavigationState state) {
    if (state.logoutStatus case ProgressStatusSuccess<bool>()) {
      _appRouteGenerator.go('/login');
      context.read<MainNavigationBloc>().add(const MainSocketDisConnect());
      context.read<UserProfileBloc>().add(const UserLoggedOut());
    }
  }

  @override
  Widget build(BuildContext context) {
    final language = context.select<LocalizationBloc, Language>((value) => value.state.selectedLanguage);
    final themes = SecuritySaasAppTheme(context);
    final themeState = BlocProvider.of<ThemeBloc>(context, listen: true).state;

    return MultiBlocListener(
      listeners: [
        BlocListener<UserProfileBloc, UserProfileState>(
          listenWhen: (previous, current) => previous.isUserAuthorized != current.isUserAuthorized,
          listener: _onUserAuthorizedStatusChanged,
        ),
        BlocListener<MainNavigationBloc, MainNavigationState>(
          listenWhen: (previous, current) => previous.logoutStatus != current.logoutStatus,
          listener: _onForceLogout,
        ),
      ],
      child: MaterialApp.router(
        debugShowCheckedModeBanner: false,
        restorationScopeId: 'security_saas',
        onGenerateTitle: (context) => AppLocalizations.of(context).appName,
        themeMode: themeState.themeMode,
        theme: themes.lightTheme,
        darkTheme: themes.darkTheme,
        locale: Locale(language.languageCode),
        supportedLocales: AppLocalizations.delegate.supportedLocales,
        routerConfig: _appRouteGenerator.routerConfig,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          FlutterQuillLocalizations.delegate,
        ],
        builder: (context, child) {
          return MediaQuery(
            data: MediaQuery.of(context).copyWith(textScaler: TextScaler.noScaling),
            child: child!,
          );
        },
      ),
    );
  }
}
