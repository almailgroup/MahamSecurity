import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/core/helper/notification_helper.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/notification_repository.dart';
import 'package:security_saas/src/presentation/logic/notification.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/subscription_mixin.dart';

final class NotificationBloc extends BaseBloc<NotificationEvent, NotificationState> with StreamSubscriptionMixin {
  GlobalKey<NavigatorState> navigatorKey;

  NotificationBloc(
    this.navigatorKey, {
    required CommonRepository commonRepository,
    required NotificationRepository notificationRepository,
    required LoadingHandler loadingHandler,
  }) : _commonRepository = commonRepository,
       _notificationRepository = notificationRepository,
       _loadingHandler = loadingHandler,
       super(const NotificationInitialState()) {
    on<NotificationInitialize>(_onNotificationInitialize);
    on<NotificationReceived>(_onNotificationReceived);
    on<NotificationOpenedApp>(_onNotificationOpenedApp);
    on<PushNotificationRead>(_onPushNotificationRead);

    addAllSubscriptions([
      _commonRepository.onRemoveMessage.listen(_onRemoveMessage),
      _commonRepository.onRemoteMessageOpenedApp.listen(_onRemoteMessageOpenedApp),
    ]);

    add(const NotificationInitialize());
  }

  static const _categoryGeneralNotification = 'security-saas-notifications';
  static const _categoryEmergencyNotification = 'emergency_channel';
  static const _androidNotificationIcon = '@drawable/ic_notification';

  final CommonRepository _commonRepository;
  late final FlutterLocalNotificationsPlugin _notificationsPlugin = FlutterLocalNotificationsPlugin();
  final LoadingHandler _loadingHandler;
  final NotificationRepository _notificationRepository;

  @override
  Future<void> close() {
    cancelAllSubscriptions();
    return super.close();
  }

  PushNotificationData _getPushNotification(RemoteNotification notification) {
    String? imageUrl;
    if (Platform.isAndroid) imageUrl = notification.android?.imageUrl;
    if (Platform.isIOS) imageUrl = notification.apple?.imageUrl;

    return PushNotificationData(title: notification.title, body: notification.body, imageUrl: imageUrl);
  }

  void _onRemoveMessage(RemoteMessage message) {
    Log.debug('_onFirebaseMessage');
    Log.debug(message.notification?.toMap());
    Log.debug(message.data);

    add(
      NotificationReceived(
        notificationData: message.notification != null ? _getPushNotification(message.notification!) : null,
        payloadData: message.data,
      ),
    );
    if (message.data['notificationType'] == NotificationType.supportTicketChat.value.toString()) {
      EventDispatcher.instance.dispatch(
        UpdateTicketStatus(
          status: int.parse(message.data['status'].toString()),
          ticketId: message.data['ticketId'].toString(),
        ),
      );
    }

    // When profile update is approved, refresh user profile data in real-time
    if (message.data['notificationType'] == NotificationType.profileUpdateApproved.value.toString()) {
      EventDispatcher.instance.dispatch(const RefreshUserProfileEvent());
    }
    if (notificationRefreshesPendingCounts(int.tryParse(message.data['notificationType']?.toString() ?? ''))) {
      EventDispatcher.instance.dispatch(const RefreshDashboardSummaryEvent());
    }
  }

  void _onRemoteMessageOpenedApp(RemoteMessage message) {
    Log.debug('_onFirebaseMessageOpenedApp');
    Log.debug(message.notification?.toMap());
    Log.debug(message.data);

    add(
      NotificationOpenedApp(
        notificationData: message.notification != null ? _getPushNotification(message.notification!) : null,
        payloadData: message.data,
      ),
    );
  }

  void _onDidReceiveNotificationResponse(NotificationResponse event) {
    Log.debug('_onDidReceiveNotificationResponse -> $event -> ${event.payload}');
    if (event.payload == null) return;
    final payloadData = jsonDecode(event.payload!);
    Log.debug('notification type ->${payloadData['notificationType']}');
    add(NotificationOpenedApp(payloadData: payloadData as Map<String, dynamic>));
  }

  Future<bool> _resolveNotificationPermission() async {
    final permissionResult = await PermissionHelper.notification.requestPermission();
    return permissionResult == PermissionResult.granted;
  }

  Future<void> _showGeneralNotification({
    required String title,
    String? body,
    Map<String, dynamic> payload = const {},
  }) async {
    Log.debug('_showGeneralNotification called=======>');
    final notificationType = payload['notificationType']?.toString();
    final notificationId = payload.hashCode;

    final hasPermission = await _resolveNotificationPermission();
    Log.debug('_showGeneralNotification called=======>$hasPermission');

    if (!hasPermission) return;

    final androidDetails = AndroidNotificationDetails(
      _categoryGeneralNotification,
      'General Notifications',
      icon: _androidNotificationIcon,
      groupKey: notificationType,
      playSound: true,
      styleInformation: BigTextStyleInformation(body ?? ''),
    );
    final iosDetails = const DarwinNotificationDetails(
      categoryIdentifier: _categoryGeneralNotification,
      presentAlert: true,
      presentSound: true,
    );
    final notificationDetails = NotificationDetails(android: androidDetails, iOS: iosDetails);

    await _notificationsPlugin.show(notificationId, title, body, notificationDetails, payload: jsonEncode(payload));
  }

  Future<void> _showEmergencyNotification({
    required String title,
    String? body,
    Map<String, dynamic> payload = const {},
  }) async {
    Log.debug('_showEmergencyNotification called=======>');
    final notificationId = payload.hashCode;

    final hasPermission = await _resolveNotificationPermission();
    if (!hasPermission) return;

    final androidDetails = AndroidNotificationDetails(
      _categoryEmergencyNotification,
      'Emergency Alerts',
      channelDescription: 'Channel for emergency alerts',
      icon: _androidNotificationIcon,
      importance: Importance.max,
      priority: Priority.high,
      playSound: true,
      enableVibration: true,
      sound: const RawResourceAndroidNotificationSound('emergency_alert'),
      styleInformation: BigTextStyleInformation(body ?? ''),
    );
    const iosDetails = DarwinNotificationDetails(
      presentAlert: true,
      presentBadge: true,
      presentSound: true,
      sound: 'emergency_alert.caf',
    );
    final notificationDetails = NotificationDetails(android: androidDetails, iOS: iosDetails);

    await _notificationsPlugin.show(notificationId, title, body, notificationDetails, payload: jsonEncode(payload));
  }

  bool _isSosNotification(Map<String, dynamic>? payload, PushNotificationData? notificationData) {
    final notificationType = int.tryParse(payload?['notificationType']?.toString() ?? '');
    if (notificationType == NotificationType.sosNotification.value) return true;
    if (payload?['channel_id'] == _categoryEmergencyNotification) return true;
    if (payload?['sound'] == 'emergency_alert') return true;
    return notificationData?.title?.contains('SOS') ?? false;
  }

  FutureOr<void> _onNotificationInitialize(NotificationInitialize event, Emitter<NotificationState> emit) async {
    await _resolveNotificationPermission();
    _commonRepository.initialMessage.then((value) {
      if (value != null) _onRemoteMessageOpenedApp(value);
    });
    const androidSettings = AndroidInitializationSettings(_androidNotificationIcon);
    const iosSettings = DarwinInitializationSettings(
      requestAlertPermission: true,
      requestBadgePermission: true,
      requestSoundPermission: true,
      notificationCategories: [
        DarwinNotificationCategory(
          _categoryGeneralNotification,
          options: {DarwinNotificationCategoryOption.allowAnnouncement},
        ),
      ],
    );
    const settings = InitializationSettings(android: androidSettings, iOS: iosSettings);
    await _notificationsPlugin.initialize(
      settings,
      onDidReceiveNotificationResponse: _onDidReceiveNotificationResponse,
    );
    _notificationsPlugin
        .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(
          const AndroidNotificationChannel(
            _categoryGeneralNotification,
            'General Notifications',
            importance: Importance.max,
            playSound: true,
          ),
        );
    _notificationsPlugin
        .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(
          const AndroidNotificationChannel(
            _categoryEmergencyNotification,
            'Emergency Alerts',
            description: 'Channel for emergency alerts',
            importance: Importance.max,
            playSound: true,
            sound: RawResourceAndroidNotificationSound('emergency_alert'),
          ),
        );
    if (Platform.isIOS) {
      await _notificationsPlugin
          .resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()
          ?.requestPermissions(alert: true, badge: true, sound: true);
    }

    _notificationsPlugin.getNotificationAppLaunchDetails().then((value) {
      if (value != null && value.didNotificationLaunchApp && value.notificationResponse != null) {
        _onDidReceiveNotificationResponse(value.notificationResponse!);
      }
    });
  }

  void _onNotificationReceived(NotificationReceived event, Emitter<NotificationState> emit) {
    Log.debug('_onNotificationReceived called====>');
    if (event.notificationData?.title == null) return;

    final payload = event.payloadData ?? {};
    final title = event.notificationData!.title ?? 'Alert Notification';
    final body = event.notificationData?.body;

    if (_isSosNotification(payload, event.notificationData)) {
      _showEmergencyNotification(title: title, body: body, payload: payload);
      return;
    }

    _showGeneralNotification(title: title, body: body, payload: payload);
  }

  FutureOr<void> _onNotificationOpenedApp(NotificationOpenedApp event, Emitter<NotificationState> emit) {
    final data = event.payloadData;
    final ctx = navigatorKey.currentContext;

    if (ctx == null || !ctx.mounted || data == null) return null;

    final notificationTypeRaw = data['notificationType']?.toString();
    final notificationId = data['notificationId'] as String?;

    String? subject;
    String? supportTicketId;
    String? status;
    String? userType;
    int? supportTicketDetailsUserType;

    final typeValue = int.tryParse(notificationTypeRaw ?? '');

    final type = NotificationTypeExtension.fromValue(typeValue);
    if (type == null) return null;

    if (type == NotificationType.localDownload) {
      final filePath = data['filePath'] as String?;
      if (filePath != null) {
        ExportService.openDownloadedFile(filePath);
      }
      return null;
    }

    final attendanceId = data['attendanceId'] as String?;

    userType = data['userType']?.toString();
    if (type == NotificationType.supportTicketChat ||
        type == NotificationType.createSupportTicket ||
        type == NotificationType.supportTicketClose ||
        type == NotificationType.supportTicketAssigned ||
        type == NotificationType.supportTicketEscalated ||
        type == NotificationType.supportTicketReminder) {
      subject = data['subject']?.toString();
      supportTicketId = data['ticketId']?.toString();
      status = data['status']?.toString();
    }

    if (type == NotificationType.supportTicketReminder) {
      supportTicketDetailsUserType = _readSupportTicketDetailsUserType(data);
    }

    Log.debug('Background Notification called');

    final sosAlertId = data['sosId'] as String?;

    final profileRequestId = data['profileRequestId'] as String?;
    final selfieReminderId = data['selfieReminderId'] as String?;

    final complainId = data['complainId'] as String? ?? data['complaintId'] as String?;
    final guardId = data['guardId'] as String?;
    final announcementId = data['announcementId'] as String?;
    final policyId = data['policyId'] as String?;
    final penaltyId = data['penaltyId'] as String?;
    final leaveId = data['leaveId'] as String?;
    final incidentReportId = data['incidentReportId'] as String?;
    final taskId = data['taskId'] as String?;
    final deliveryId = data['deliveryId']?.toString();
    final chatCommonId = data['commonId']?.toString();
    final chatSenderId = data['senderId']?.toString();

    void handleOnTap() {
      NotificationHelper.handleNotificationTap(
        context: ctx,
        type: type,
        subject: subject,
        supportTicketId: supportTicketId,
        status: status,
        userType: userType,
        supportTicketDetailsUserType: supportTicketDetailsUserType,
        attendanceId: attendanceId,
        sosAlertId: sosAlertId,
        profileRequestId: profileRequestId,
        selfieReminderId: selfieReminderId,
        complainId: complainId,
        guardId: guardId,
        announcementId: announcementId,
        policyId: policyId,
        penaltyId: penaltyId,
        leaveId: leaveId,
        incidentReportId: incidentReportId,
        taskId: taskId,
        deliveryId: deliveryId,
        chatCommonId: chatCommonId,
        chatSenderId: chatSenderId,
      );
    }

    if (notificationId == null) {
      handleOnTap();
    } else {
      add(PushNotificationRead(onSuccess: handleOnTap, notificationId: notificationId));
    }
  }

  Future<void> _onPushNotificationRead(PushNotificationRead event, Emitter<NotificationState> emit) async {
    try {
      final result = await processRequest(() {
        return _notificationRepository.readSingleNotification(notificationId: event.notificationId);
      }, loadingHandler: (val) => _loadingHandler.handleLoading(false));
      if (result ?? false) {
        event.onSuccess.call();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}

int? _readSupportTicketDetailsUserType(Map<String, dynamic> data) {
  final userType = data['senderType'];
  if (userType is num) return userType.toInt();
  if (userType is String) return int.tryParse(userType);
  return null;
}
