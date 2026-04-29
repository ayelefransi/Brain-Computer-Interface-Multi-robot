#include "BCI_Mainwindow.h"
#include <QIcon>
#include <robot2BCI.h>
#include <QApplication>

int main(int argc, char *argv[])
{
    QApplication a(argc, argv);
    
    // Inject a Modern Dark Theme QSS
    QString darkTheme = R"(
        /* Global Font and Background */
        * {
            font-family: 'Segoe UI', 'Inter', 'Roboto', sans-serif;
            color: #E0E0E0;
        }
        QMainWindow, QDialog, QWidget {
            background-color: #1E1E2E;
        }

        /* Buttons */
        QPushButton {
            background-color: #313244;
            color: #CBA6F7;
            border: 1px solid #45475A;
            border-radius: 6px;
            padding: 8px 16px;
            font-weight: bold;
        }
        QPushButton:hover {
            background-color: #45475A;
            color: #F5E0DC;
        }
        QPushButton:pressed {
            background-color: #585B70;
        }

        /* Input Fields */
        QLineEdit {
            background-color: #11111B;
            border: 1px solid #313244;
            border-radius: 4px;
            padding: 4px 8px;
            color: #CDD6F4;
            selection-background-color: #89B4FA;
        }
        QLineEdit:focus {
            border: 1px solid #89B4FA;
        }

        /* Progress Bars */
        QProgressBar {
            background-color: #313244;
            border: 1px solid #45475A;
            border-radius: 4px;
            text-align: center;
            color: white;
            font-weight: bold;
        }
        QProgressBar::chunk {
            background-color: #A6E3A1;
            border-radius: 3px;
        }

        /* Group Boxes */
        QGroupBox {
            border: 1px solid #313244;
            border-radius: 6px;
            margin-top: 18px;
            background-color: #181825;
        }
        QGroupBox::title {
            subcontrol-origin: margin;
            subcontrol-position: top left;
            padding: 0 4px;
            color: #89B4FA;
            font-weight: bold;
            top: -2px;
        }

        /* Tabs */
        QTabWidget::pane {
            border: 1px solid #313244;
            background-color: #181825;
            border-radius: 6px;
        }
        QTabBar::tab {
            background: #11111B;
            color: #A6ADC8;
            padding: 8px 16px;
            border-top-left-radius: 6px;
            border-top-right-radius: 6px;
            border: 1px solid #313244;
            border-bottom: none;
            margin-right: 2px;
        }
        QTabBar::tab:selected {
            background: #181825;
            color: #89B4FA;
            font-weight: bold;
        }
        QTabBar::tab:hover:!selected {
            background: #313244;
        }

        /* Labels and Text Browser */
        QTextBrowser {
            background-color: #11111B;
            border: 1px solid #313244;
            border-radius: 4px;
            color: #A6ADC8;
        }
        QLabel {
            color: #BAC2DE;
            background: transparent;
        }

        /* Status Bar */
        QStatusBar {
            background-color: #11111B;
            color: #A6ADC8;
            border-top: 1px solid #313244;
        }
    )";
    a.setStyleSheet(darkTheme);

    QString myDir=QCoreApplication::applicationDirPath();
    QDir::setCurrent(myDir);
    a.setWindowIcon(QIcon(":/app.png"));

    //Initialize ROS
    ros::init(argc,argv,"bci_control_node");
    ros::Time::init();
    ROS_INFO("start bci_control process");

    nubot::Robot2BCI robot2BCI;
    MainWindow w(robot2BCI.robot2BCI_info,robot2BCI.BCI2robot_info,robot2BCI.BCI_signal_info);
    // w.show(); // Disabled Qt GUI in favor of React UI

    robot2BCI.start();
    return a.exec();
}
